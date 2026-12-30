import { describe, expect, it } from 'vitest';
import { assertTransactionalSql } from '../src/platform/migrate.js';

describe('запрет нетранзакционных миграций', () => {
  it('обычная DDL-миграция проходит', () => {
    expect(() => assertTransactionalSql('0006_x.sql', 'create table foo (id int);')).not.toThrow();
  });

  it('CREATE INDEX CONCURRENTLY отклоняется с указанием причины', () => {
    const sql = 'create index concurrently idx_foo on foo (id);';
    expect(() => assertTransactionalSql('0006_x.sql', sql)).toThrow(/CONCURRENTLY/);
  });

  it('регистр и перенос строки не обманывают проверку', () => {
    expect(() => assertTransactionalSql('0007_y.sql', 'create index\n  concurrently idx on t (c);')).toThrow(/CONCURRENTLY/);
  });
});
