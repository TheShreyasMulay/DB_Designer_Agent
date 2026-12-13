import { describe, it, expect } from 'vitest';
import { compileSQL } from './sqlCompiler';
import { compileMermaid } from './mermaidCompiler';
import type { SchemaDefinition } from './types';

const sampleSchema: SchemaDefinition = {
  id: 'schema-1',
  name: 'Store Schema',
  description: 'Sample ecommerce schema',
  dialect: 'postgresql',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  tables: [
    {
      id: 't1',
      name: 'users',
      columns: [
        {
          id: 'c1',
          name: 'id',
          type: 'serial',
          isPrimaryKey: true,
          isNullable: false,
          isUnique: true,
        },
        {
          id: 'c2',
          name: 'email',
          type: 'varchar',
          length: 255,
          isPrimaryKey: false,
          isNullable: false,
          isUnique: true,
        },
      ],
      indexes: [
        {
          id: 'i1',
          name: 'idx_users_email',
          columns: ['email'],
          isUnique: true,
          type: 'btree',
        },
      ],
      foreignKeys: [],
    },
    {
      id: 't2',
      name: 'orders',
      columns: [
        {
          id: 'c3',
          name: 'id',
          type: 'serial',
          isPrimaryKey: true,
          isNullable: false,
          isUnique: true,
        },
        {
          id: 'c4',
          name: 'user_id',
          type: 'integer',
          isPrimaryKey: false,
          isNullable: false,
          isUnique: false,
        },
      ],
      indexes: [
        {
          id: 'i2',
          name: 'idx_orders_user_id',
          columns: ['user_id'],
          isUnique: false,
          type: 'btree',
        },
      ],
      foreignKeys: [
        {
          id: 'fk1',
          constraintName: 'fk_orders_user',
          columnName: 'user_id',
          referencedTable: 'users',
          referencedColumn: 'id',
          onDelete: 'CASCADE',
        },
      ],
    },
  ],
  relationships: [
    {
      id: 'r1',
      name: 'users_have_orders',
      sourceTable: 'users',
      sourceColumn: 'id',
      targetTable: 'orders',
      targetColumn: 'user_id',
      cardinality: 'one-to-many',
      onDelete: 'CASCADE',
    },
  ],
  storedProcedures: [],
  functions: [],
  views: [],
  triggers: [],
};

describe('SQLCompiler', () => {
  it('compiles PostgreSQL DDL with CASCADE drops and IF NOT EXISTS indexes', () => {
    const sql = compileSQL(sampleSchema);
    expect(sql).toContain('CREATE TABLE "users"');
    expect(sql).toContain('DROP TABLE IF EXISTS "users" CASCADE;');
    expect(sql).toContain('CREATE UNIQUE INDEX IF NOT EXISTS "idx_users_email"');
    expect(sql).toContain('FOREIGN KEY ("user_id")');
  });

  it('compiles MySQL DDL without CASCADE on DROP TABLE and without IF NOT EXISTS on CREATE INDEX', () => {
    const mysqlSql = compileSQL({ ...sampleSchema, dialect: 'mysql' });
    expect(mysqlSql).toContain('CREATE TABLE `users`');
    expect(mysqlSql).toContain('DROP TABLE IF EXISTS `users`;');
    expect(mysqlSql).not.toContain('DROP TABLE IF EXISTS `users` CASCADE');
    expect(mysqlSql).toContain('CREATE UNIQUE INDEX `idx_users_email`');
    expect(mysqlSql).not.toContain('CREATE UNIQUE INDEX IF NOT EXISTS');
  });

  it('compiles SQLite DDL without CASCADE on DROP TABLE', () => {
    const sqliteSql = compileSQL({ ...sampleSchema, dialect: 'sqlite' });
    expect(sqliteSql).toContain('DROP TABLE IF EXISTS `users`;');
    expect(sqliteSql).not.toContain('DROP TABLE IF EXISTS `users` CASCADE');
    expect(sqliteSql).toContain('ON DELETE CASCADE');
  });
});

describe('MermaidCompiler', () => {
  it('compiles valid erDiagram syntax with tables and relationships', () => {
    const diagram = compileMermaid(sampleSchema);
    expect(diagram).toContain('erDiagram');
    expect(diagram).toContain('users {');
    expect(diagram).toContain('orders {');
    expect(diagram).toContain('users ||--o{ orders : "users_have_orders"');
  });
});
