#!/usr/bin/env node
// Генератор документа схемы БД контура: читает живую базу и пишет markdown.
// Источник истины — миграции apps/api/src/migrations; документ отражает фактическое состояние.
//
//   DATABASE_URL=postgres://ssq:ssq@localhost:5433/ssq \
//     node infra/schema-doc.mjs --out ../SSQ-site/docs/platform/specs/schema.md
//
// Руками файл не править: пояснения к решениям — в проектном документе, ссылка на него в шапке.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Client } from 'pg';

const SCHEMAS = ['identity', 'leads', 'clients', 'projects', 'audit', 'platform'];

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const out = resolve(arg('out', 'schema.md'));
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL не задан');
  process.exit(1);
}

const list = (rows) => rows.map((r) => `\`${r}\``).join(', ');

const client = new Client({ connectionString: url });
await client.connect();

const { rows: tables } = await client.query(
  `select table_schema, table_name
     from information_schema.tables
    where table_schema = any($1) and table_type = 'BASE TABLE'
    order by table_schema, table_name`,
  [SCHEMAS],
);
const { rows: columns } = await client.query(
  `select table_schema, table_name, column_name,
          case when data_type = 'USER-DEFINED' then udt_name else data_type end as type,
          is_nullable, column_default
     from information_schema.columns
    where table_schema = any($1)
    order by table_schema, table_name, ordinal_position`,
  [SCHEMAS],
);
const { rows: constraints } = await client.query(
  `select n.nspname as table_schema, c.relname as table_name, con.conname, con.contype,
          pg_get_constraintdef(con.oid) as definition
     from pg_constraint con
     join pg_class c on c.oid = con.conrelid
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = any($1)
    order by n.nspname, c.relname, con.conname`,
  [SCHEMAS],
);
const { rows: indexes } = await client.query(
  `select schemaname as table_schema, tablename as table_name, indexname, indexdef
     from pg_indexes
    where schemaname = any($1)
    order by schemaname, tablename, indexname`,
  [SCHEMAS],
);

const byKey = (rows) => {
  const map = new Map();
  for (const r of rows) {
    const key = `${r.table_schema}.${r.table_name}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(r);
  }
  return map;
};
const cols = byKey(columns);
const cons = byKey(constraints);
const idx = byKey(indexes);

const lines = [
  '# Схема БД контура',
  '',
  '> Документ генерируется из живой базы, руками не править. Регенерация:',
  '> `cd ../ssq-platform && DATABASE_URL=postgres://ssq:ssq@localhost:5433/ssq node infra/schema-doc.mjs --out ../SSQ-site/docs/platform/specs/schema.md`',
  '',
  'Источник истины — миграции `apps/api/src/migrations/*.sql` в репозитории `ssq-platform`;',
  'правила границ (schema на модуль, без междоменных FK) и пояснения к ключам — в [проектном документе](spec001-platform-design.md) (раздел 8).',
  'ER-диаграмма связей, построенная по этому документу, — [schema_erd.md](schema_erd.md).',
  '',
  `Схем: ${SCHEMAS.length}, таблиц: ${tables.length}.`,
  '',
];

for (const schema of SCHEMAS) {
  const inSchema = tables.filter((t) => t.table_schema === schema);
  if (!inSchema.length) continue;
  lines.push(`## ${schema}`, '');
  for (const t of inSchema) {
    const key = `${t.table_schema}.${t.table_name}`;
    lines.push(`### ${key}`, '');
    lines.push('| Поле | Тип | NULL | По умолчанию |', '|---|---|---|---|');
    for (const c of cols.get(key) ?? []) {
      const def = c.column_default ? `\`${c.column_default}\`` : '—';
      lines.push(`| ${c.column_name} | ${c.type} | ${c.is_nullable === 'YES' ? 'да' : 'нет'} | ${def} |`);
    }
    lines.push('');
    const cs = (cons.get(key) ?? []).filter((c) => c.contype !== 'n');
    const constraintNames = new Set(cs.map((c) => c.conname));
    if (cs.length) {
      const byType = { p: 'PK', u: 'UNIQUE', f: 'FK', c: 'CHECK', x: 'EXCLUDE' };
      for (const c of cs) lines.push(`- ${byType[c.contype] ?? c.contype}: ${c.conname} — \`${c.definition}\``);
      lines.push('');
    }
    const is = (idx.get(key) ?? []).filter(
      (i) => !constraintNames.has(i.indexname) && !/PRIMARY KEY|UNIQUE CONSTRAINT/.test(i.indexdef),
    );
    if (is.length) {
      lines.push('Индексы:');
      for (const i of is) lines.push(`- \`${i.indexname}\` — ${i.indexdef.replace(/^CREATE (UNIQUE )?INDEX /, '')}`);
      lines.push('');
    }
  }
}

const { rows: fks } = await client.query(
  `select count(*)::int as total,
          count(*) filter (where n1.nspname <> n2.nspname)::int as cross_schema
     from pg_constraint con
     join pg_class c on c.oid = con.conrelid
     join pg_namespace n1 on n1.oid = c.relnamespace
     join pg_class rc on rc.oid = con.confrelid
     join pg_namespace n2 on n2.oid = rc.relnamespace
    where n1.nspname = any($1) and con.contype = 'f'`,
  [SCHEMAS],
);
lines.push(
  `FK: ${fks[0].total}, из них межсхемных: ${fks[0].cross_schema}` +
    (fks[0].cross_schema === 0 ? ' — правило ADR-014 соблюдено.' : ' — НАРУШЕНИЕ правила ADR-014.'),
  '',
);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, lines.join('\n'), 'utf8');
console.log(`schema-doc: ${out} (таблиц ${tables.length}, схем ${SCHEMAS.length})`);
await client.end();
