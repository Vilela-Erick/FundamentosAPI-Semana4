import 'reflect-metadata';
import { describe, expect, it, jest } from '@jest/globals';
import { dataSourceOptions } from '../dist/database/data-source.js';
import { InitialSchema1710000001000 } from '../dist/database/migrations/1710000001000-InitialSchema.js';
import { CreateUsersTable1710000002000 } from '../dist/database/migrations/1710000002000-CreateUsersTable.js';
import { AddRolesAndOwnership1710000003000 } from '../dist/database/migrations/1710000003000-AddRolesAndOwnership.js';

function createQueryRunnerSpy() {
  const queries = [];
  return {
    queries,
    queryRunner: {
      query: jest.fn(async (sql) => {
        queries.push(sql.replace(/\s+/g, ' ').trim());
      }),
    },
  };
}

describe('Configuración de DataSource y registro de migraciones', () => {
  it('desactiva synchronize y registra las entidades y migraciones en orden', () => {
    expect(dataSourceOptions.type).toBe('postgres');
    expect(dataSourceOptions.synchronize).toBe(false);
    expect(dataSourceOptions.migrationsTableName).toBe('migrations');

    const entityNames = dataSourceOptions.entities.map((entity) => entity.name);
    expect(entityNames).toEqual([
      'Organizer',
      'Event',
      'Attendee',
      'Registration',
      'User',
    ]);

    const migrationClasses = dataSourceOptions.migrations;
    expect(migrationClasses).toEqual([
      InitialSchema1710000001000,
      CreateUsersTable1710000002000,
      AddRolesAndOwnership1710000003000,
    ]);

    const timestamps = migrationClasses.map((MigrationClass) => {
      const match = MigrationClass.name.match(/(\d{13})$/);
      return match ? Number(match[1]) : NaN;
    });
    expect(timestamps.every((ts) => Number.isFinite(ts))).toBe(true);
    expect([...timestamps].sort((a, b) => a - b)).toEqual(timestamps);
  });
});

describe('Migraciones unitarias con QueryRunner simulado', () => {
  it('InitialSchema1710000001000 crea tablas y FKs en up y las revierte en orden inverso', async () => {
    const migration = new InitialSchema1710000001000();
    const upSpy = createQueryRunnerSpy();
    await migration.up(upSpy.queryRunner);

    const upSql = upSpy.queries.join('\n');
    expect(upSql).toContain('CREATE TABLE IF NOT EXISTS "organizers"');
    expect(upSql).toContain('CREATE TABLE IF NOT EXISTS "events"');
    expect(upSql).toContain(
      'ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "organizerId" integer',
    );
    expect(upSql).toContain('FK_events_organizerId');
    expect(upSql).toContain('ON DELETE SET NULL');
    expect(upSql).toContain('CREATE TABLE IF NOT EXISTS "attendees"');
    expect(upSql).toContain('CREATE TABLE IF NOT EXISTS "registrations"');
    expect(upSql).toContain('UQ_registrations_eventId_attendeeId');
    expect(upSql).toContain('FK_registrations_eventId');
    expect(upSql).toContain('FK_registrations_attendeeId');
    expect(upSql).toContain('ON DELETE CASCADE');

    const downSpy = createQueryRunnerSpy();
    await migration.down(downSpy.queryRunner);
    expect(downSpy.queries).toEqual([
      'DROP TABLE IF EXISTS "registrations";',
      'DROP TABLE IF EXISTS "attendees";',
      'ALTER TABLE "events" DROP CONSTRAINT IF EXISTS "FK_events_organizerId";',
      'DROP TABLE IF EXISTS "events";',
      'DROP TABLE IF EXISTS "organizers";',
    ]);
  });

  it('CreateUsersTable1710000002000 crea y elimina la tabla users', async () => {
    const migration = new CreateUsersTable1710000002000();
    const upSpy = createQueryRunnerSpy();
    await migration.up(upSpy.queryRunner);

    expect(upSpy.queries).toHaveLength(1);
    expect(upSpy.queries[0]).toContain('CREATE TABLE IF NOT EXISTS "users"');
    expect(upSpy.queries[0]).toContain('"email" character varying NOT NULL UNIQUE');
    expect(upSpy.queries[0]).toContain(
      '"role" character varying NOT NULL DEFAULT \'user\'',
    );

    const downSpy = createQueryRunnerSpy();
    await migration.down(downSpy.queryRunner);
    expect(downSpy.queries).toEqual(['DROP TABLE IF EXISTS "users";']);
  });

  it('AddRolesAndOwnership1710000003000 normaliza roles, agrega CHECK y userId y los revierte', async () => {
    const migration = new AddRolesAndOwnership1710000003000();
    const upSpy = createQueryRunnerSpy();
    await migration.up(upSpy.queryRunner);

    expect(upSpy.queries).toEqual([
      "UPDATE users SET role = 'user' WHERE role <> 'user'",
      'ALTER TABLE users ADD CONSTRAINT "CHK_users_role" CHECK (role IN (\'user\', \'admin\'))',
      'ALTER TABLE "organizers" ADD COLUMN "userId" integer UNIQUE, ADD CONSTRAINT "FK_organizers_user" FOREIGN KEY ("userId") REFERENCES users (id) ON DELETE SET NULL',
      'ALTER TABLE "attendees" ADD COLUMN "userId" integer UNIQUE, ADD CONSTRAINT "FK_attendees_user" FOREIGN KEY ("userId") REFERENCES users (id) ON DELETE SET NULL',
    ]);

    const downSpy = createQueryRunnerSpy();
    await migration.down(downSpy.queryRunner);
    expect(downSpy.queries).toEqual([
      'ALTER TABLE "attendees" DROP COLUMN "userId"',
      'ALTER TABLE "organizers" DROP COLUMN "userId"',
      'ALTER TABLE users DROP CONSTRAINT "CHK_users_role"',
    ]);
  });
});
