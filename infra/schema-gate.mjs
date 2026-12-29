#!/usr/bin/env node
// Гейт схемы БД: сверяет закоммиченный документ схемы с тем, что дают миграции.
//
// База для сверки — всегда чистая, но контейнер поднимается только при необходимости:
//   1) если локальный `infra/docker-compose.yml` уже поднят — во временной базе внутри него
//      (create database → миграции → генерация → drop database), ~2–3 с;
//   2) иначе — одноразовый postgres:18 (нужен в CI или на машине без локальной базы).
// Чистая база обязательна: в рабочей базе разработчика схема может отличаться от миграций
// (ручные alter, недокатанная миграция), и гейт перестал бы ей врать.
//
//   node infra/schema-gate.mjs                 # сверить с ../SSQ-site/docs/platform/specs/schema.md
//   node infra/schema-gate.mjs --doc <путь>
//   node infra/schema-gate.mjs --update        # перезаписать документ после осознанной миграции
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const doc = resolve(arg('doc') ?? join(repo, '..', 'SSQ-site', 'docs', 'platform', 'specs', 'schema.md'));
const update = process.argv.includes('--update');

const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', ...opts }).trim();
const quiet = (cmd, args) => spawnSync(cmd, args, { stdio: 'ignore' }).status === 0;

function fail(msg) {
  console.error(`schema-gate: ${msg}`);
  process.exit(1);
}

if (!quiet('docker', ['info'])) fail('docker недоступен');

// --- 1. Локальная база во временной схеме, если compose поднят ---
function localDatabase() {
  const id = spawnSync('docker', ['compose', '-f', join(repo, 'infra', 'docker-compose.yml'), 'ps', '-q', 'postgres'], {
    encoding: 'utf8',
  });
  if (id.status !== 0 || !id.stdout.trim()) return null;
  const name = sh('docker', ['inspect', '-f', '{{.Name}}', id.stdout.trim()]).replace(/^\//, '');
  const mapping = spawnSync('docker', ['port', id.stdout.trim(), '5432/tcp'], { encoding: 'utf8' });
  if (mapping.status !== 0 || !mapping.stdout.trim()) return null;
  const port = mapping.stdout.trim().split('\n')[0].split(':').pop();
  const db = `ssq_schema_gate_${process.pid}`;
  const psql = (...args) => sh('docker', ['exec', id.stdout.trim(), 'psql', '-U', 'ssq', '-d', 'postgres', ...args]);
  psql('-q', '-c', `create database ${db}`);
  return {
    url: `postgres://ssq:ssq@127.0.0.1:${port}/${db}`,
    via: `временная база ${db} в контейнере ${name}`,
    cleanup: () => psql('-q', '-c', `drop database if exists ${db} with (force)`),
  };
}

// --- 2. Одноразовый контейнер ---
function ephemeralDatabase() {
  const name = `ssq-schema-gate-${process.pid}`;
  sh('docker', ['run', '-d', '--rm', '--name', name, '-e', 'POSTGRES_PASSWORD=gate', '-p', '127.0.0.1::5432', 'postgres:18']);
  const port = sh('docker', ['port', name, '5432/tcp']).split('\n')[0].split(':').pop();
  for (let i = 0; i < 60; i++) {
    if (quiet('docker', ['exec', name, 'pg_isready', '-U', 'postgres'])) break;
    spawnSync('sleep', ['1']);
  }
  return {
    url: `postgres://postgres:gate@127.0.0.1:${port}/postgres`,
    via: `одноразовый контейнер ${name}`,
    cleanup: () => spawnSync('docker', ['rm', '-f', name], { stdio: 'ignore' }),
  };
}

const db = localDatabase() ?? ephemeralDatabase();
let code = 0;
process.on('exit', () => {
  try {
    db.cleanup();
  } catch {
    /* уборка не должна менять код возврата */
  }
});
process.on('SIGINT', () => process.exit(130));

// Миграции — тем же кодом, что в проде. cwd = корень репозитория, чтобы loadEnvFile
// не подхватил корневой .env разработчика и не подменил DATABASE_URL.
const migrate = spawnSync('npx', ['tsx', 'apps/api/src/platform/migrate-cli.ts'], {
  cwd: repo,
  // migrate-cli валидирует конфиг целиком: JWT_SECRET нужен, но в гейте не используется.
  env: { ...process.env, DATABASE_URL: db.url, NODE_ENV: 'test', JWT_SECRET: 'schema-gate-placeholder' },
  encoding: 'utf8',
});
if (migrate.status !== 0) {
  console.error(migrate.stdout, migrate.stderr);
  fail(`миграции не применились (${db.via})`);
}

const tmp = mkdtempSync(join(tmpdir(), 'ssq-schema-'));
const fresh = join(tmp, 'schema.md');
try {
  const gen = spawnSync('node', [join(repo, 'infra', 'schema-doc.mjs'), '--out', fresh], {
    cwd: repo,
    env: { ...process.env, DATABASE_URL: db.url },
    encoding: 'utf8',
  });
  if (gen.status !== 0) fail(`генератор не отработал: ${gen.stderr.trim()}`);

  if (update) {
    execFileSync('node', [join(repo, 'infra', 'schema-doc.mjs'), '--out', doc], {
      cwd: repo,
      env: { ...process.env, DATABASE_URL: db.url },
      stdio: 'inherit',
    });
    console.log(`schema-gate: документ обновлён (${db.via}) — ${doc}`);
  } else if (!existsSync(doc)) {
    fail(`документ не найден: ${doc}\nсоздать: node infra/schema-gate.mjs --update`);
  } else {
    const diff = spawnSync('diff', ['-u', doc, fresh], { encoding: 'utf8' });
    if (diff.status !== 0) {
      const lines = (diff.stdout || '').split('\n');
      console.error(`schema-gate: схема разошлась с документом (${db.via})`);
      console.error(lines.slice(0, 60).join('\n'));
      if (lines.length > 60) console.error(`… ещё ${lines.length - 60} строк`);
      console.error(`обновить после осознанной миграции: node infra/schema-gate.mjs --update`);
      code = 1;
    } else {
      console.log(`schema-gate: ok (${db.via}) — ${doc} совпадает со схемой из миграций`);
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
