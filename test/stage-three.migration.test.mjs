import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { config } from 'dotenv';
import pg from 'pg';
import { DataSource } from 'typeorm';

import { dataSourceOptions } from '../dist/database/data-source.js';
import { InitialSchema1710000001000 } from '../dist/database/migrations/1710000001000-InitialSchema.js';
import { CreateUsersTable1710000002000 } from '../dist/database/migrations/1710000002000-CreateUsersTable.js';
import { Organizer } from '../dist/organizers/entities/organizer.entity.js';
import { Event } from '../dist/events/entities/event.entity.js';
import { Attendee } from '../dist/attendees/entities/attendee.entity.js';
import { Registration } from '../dist/registrations/entities/registration.entity.js';
import { User } from '../dist/users/entities/user.entity.js';

config({ quiet: true });

const connectionSettings = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || '5432'),
  user: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || '',
};

const adminClient = new pg.Client({
  ...connectionSettings,
  database: 'postgres',
});

async function withTempDatabase(run) {
  const database = 'nestjs_mig_' + randomBytes(8).toString('hex');
  await adminClient.query(`CREATE DATABASE "${database}"`);

  const activeSources = [];
  const openDataSource = async (
    migrations = dataSourceOptions.migrations,
  ) => {
    const source = new DataSource({
      ...dataSourceOptions,
      host: connectionSettings.host,
      port: connectionSettings.port,
      username: connectionSettings.user,
      password: connectionSettings.password,
      database,
      migrations,
    });
    await source.initialize();
    activeSources.push(source);
    return source;
  };

  try {
    return await run({ database, openDataSource });
  } finally {
    for (const source of activeSources.reverse()) {
      if (source.isInitialized) {
        await source.destroy();
      }
    }
    await adminClient.query(`DROP DATABASE IF EXISTS "${database}"`);
  }
}

async function listPublicTables(source) {
  const rows = await source.query(`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename ASC
  `);
  return rows.map((row) => row.tablename);
}

async function getColumnsMap(source, tableName) {
  const rows = await source.query(
    `
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1
    `,
    [tableName],
  );
  return Object.fromEntries(rows.map((row) => [row.column_name, row]));
}

async function getTableConstraints(source, tableName) {
  const rows = await source.query(
    `
      SELECT conname, contype
      FROM pg_constraint
      WHERE conrelid = $1::regclass
      ORDER BY conname ASC
    `,
    [tableName],
  );
  return rows;
}

async function expectPgErrorCode(promise, expectedCode) {
  try {
    await promise;
    throw new Error(`Expected PostgreSQL error ${expectedCode}, but succeeded`);
  } catch (error) {
    const code = error?.driverError?.code ?? error?.code;
    expect(code).toBe(expectedCode);
  }
}

beforeAll(async () => {
  await adminClient.connect();
}, 30000);

afterAll(async () => {
  await adminClient.end();
}, 30000);

describe('Migraciones de PostgreSQL', () => {
  it('ejecuta ciclo completo up, idempotencia, revert total y re-aplicación', async () => {
    await withTempDatabase(async ({ openDataSource }) => {
      const source = await openDataSource();

      expect(await source.showMigrations()).toBe(true);

      const executed = await source.runMigrations();
      expect(executed.map((migration) => migration.name)).toEqual([
        'InitialSchema1710000001000',
        'CreateUsersTable1710000002000',
        'AddRolesAndOwnership1710000003000',
      ]);
      expect(await source.showMigrations()).toBe(false);

      // Re-running migrations when up to date is a no-op.
      expect(await source.runMigrations()).toEqual([]);

      expect(await listPublicTables(source)).toEqual([
        'attendees',
        'events',
        'migrations',
        'organizers',
        'registrations',
        'users',
      ]);

      const migrationRows = await source.query(
        'SELECT name FROM migrations ORDER BY id ASC',
      );
      expect(migrationRows.map((row) => row.name)).toEqual([
        'InitialSchema1710000001000',
        'CreateUsersTable1710000002000',
        'AddRolesAndOwnership1710000003000',
      ]);

      // Verify columns across all migrated tables.
      const usersCols = await getColumnsMap(source, 'users');
      expect(usersCols.email.is_nullable).toBe('NO');
      expect(usersCols.role.column_default).toContain("'user'");

      const organizersCols = await getColumnsMap(source, 'organizers');
      expect(organizersCols.userId.data_type).toBe('integer');
      expect(organizersCols.userId.is_nullable).toBe('YES');

      const attendeesCols = await getColumnsMap(source, 'attendees');
      expect(attendeesCols.userId.data_type).toBe('integer');
      expect(attendeesCols.userId.is_nullable).toBe('YES');
      expect(attendeesCols.phone.is_nullable).toBe('YES');

      const eventsCols = await getColumnsMap(source, 'events');
      expect(eventsCols.organizerId.is_nullable).toBe('YES');
      expect(eventsCols.isActive.column_default).toBe('true');

      const registrationsCols = await getColumnsMap(source, 'registrations');
      expect(registrationsCols.status.column_default).toContain("'registered'");

      // Step-by-step revert: 3 -> 2 -> 1 -> 0
      await source.undoLastMigration();
      expect(
        (await source.query('SELECT name FROM migrations ORDER BY id ASC')).map(
          (row) => row.name,
        ),
      ).toEqual(['InitialSchema1710000001000', 'CreateUsersTable1710000002000']);
      expect(await getColumnsMap(source, 'organizers')).not.toHaveProperty(
        'userId',
      );
      expect(await getColumnsMap(source, 'attendees')).not.toHaveProperty(
        'userId',
      );
      expect(
        (await getTableConstraints(source, 'users')).some(
          (constraint) => constraint.conname === 'CHK_users_role',
        ),
      ).toBe(false);

      await source.undoLastMigration();
      expect(await listPublicTables(source)).toEqual([
        'attendees',
        'events',
        'migrations',
        'organizers',
        'registrations',
      ]);

      await source.undoLastMigration();
      expect(await listPublicTables(source)).toEqual(['migrations']);
      expect(await source.query('SELECT name FROM migrations')).toEqual([]);
      expect(await source.showMigrations()).toBe(true);

      // Re-apply from empty schema after full rollback.
      const reapplied = await source.runMigrations();
      expect(reapplied).toHaveLength(3);
      expect(await source.showMigrations()).toBe(false);
    });
  }, 30000);

  it('InitialSchema es idempotente y agrega organizerId sobre una tabla events heredada', async () => {
    await withTempDatabase(async ({ openDataSource }) => {
      const source = await openDataSource([InitialSchema1710000001000]);

      // Simulate a legacy events table created before organizerId existed.
      await source.query(`
        CREATE TABLE "events" (
          "id" SERIAL PRIMARY KEY,
          "name" character varying NOT NULL,
          "description" text NOT NULL,
          "date" TIMESTAMP NOT NULL,
          "location" character varying NOT NULL,
          "capacity" integer NOT NULL,
          "isActive" boolean NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
          "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
        );
      `);
      await source.query(`
        INSERT INTO "events" ("name", "description", "date", "location", "capacity")
        VALUES ('Evento previo', 'Sin organizador', '2027-05-01T10:00:00Z', 'Sala A', 50);
      `);

      const executed = await source.runMigrations();
      expect(executed.map((m) => m.name)).toEqual([
        'InitialSchema1710000001000',
      ]);

      const eventsCols = await getColumnsMap(source, 'events');
      expect(eventsCols.organizerId.data_type).toBe('integer');
      expect(eventsCols.organizerId.is_nullable).toBe('YES');

      const [preservedEvent] = await source.query(
        'SELECT name, "organizerId" FROM "events"',
      );
      expect(preservedEvent).toEqual({
        name: 'Evento previo',
        organizerId: null,
      });

      const constraints = await getTableConstraints(source, 'events');
      expect(
        constraints.some((c) => c.conname === 'FK_events_organizerId'),
      ).toBe(true);

      // Re-running InitialSchema.up directly should remain idempotent.
      const queryRunner = source.createQueryRunner();
      try {
        const migration = new InitialSchema1710000001000();
        await migration.up(queryRunner);
      } finally {
        await queryRunner.release();
      }
    });
  }, 30000);

  it('aplica unicidad y acciones referenciales ON DELETE SET NULL / CASCADE', async () => {
    await withTempDatabase(async ({ openDataSource }) => {
      const source = await openDataSource();
      await source.runMigrations();

      const [organizer] = await source.query(
        `INSERT INTO "organizers" ("name", "email") VALUES ('Org 1', 'org1@test.com') RETURNING id`,
      );
      await expectPgErrorCode(
        source.query(
          `INSERT INTO "organizers" ("name", "email") VALUES ('Org Dup', 'org1@test.com')`,
        ),
        '23505',
      );

      const [event1] = await source.query(
        `INSERT INTO "events" ("name", "description", "date", "location", "capacity", "organizerId")
         VALUES ('Conf', 'Desc', '2027-06-01T10:00:00Z', 'Auditorio', 80, $1) RETURNING id`,
        [organizer.id],
      );
      const [event2] = await source.query(
        `INSERT INTO "events" ("name", "description", "date", "location", "capacity", "organizerId")
         VALUES ('Taller', 'Desc', '2027-06-02T10:00:00Z', 'Aula 2', 30, $1) RETURNING id`,
        [organizer.id],
      );

      const [attendee1] = await source.query(
        `INSERT INTO "attendees" ("name", "email") VALUES ('Ana', 'ana@test.com') RETURNING id`,
      );
      const [attendee2] = await source.query(
        `INSERT INTO "attendees" ("name", "email") VALUES ('Luis', 'luis@test.com') RETURNING id`,
      );
      await expectPgErrorCode(
        source.query(
          `INSERT INTO "attendees" ("name", "email") VALUES ('Otra Ana', 'ana@test.com')`,
        ),
        '23505',
      );

      // Unique (eventId, attendeeId) and default status 'registered'
      const [reg] = await source.query(
        `INSERT INTO "registrations" ("eventId", "attendeeId") VALUES ($1, $2) RETURNING status`,
        [event1.id, attendee1.id],
      );
      expect(reg.status).toBe('registered');

      await expectPgErrorCode(
        source.query(
          `INSERT INTO "registrations" ("eventId", "attendeeId") VALUES ($1, $2)`,
          [event1.id, attendee1.id],
        ),
        '23505',
      );

      // Same attendee can register to another event; another attendee can register to event1.
      await source.query(
        `INSERT INTO "registrations" ("eventId", "attendeeId") VALUES ($1, $2)`,
        [event2.id, attendee1.id],
      );
      await source.query(
        `INSERT INTO "registrations" ("eventId", "attendeeId") VALUES ($1, $2)`,
        [event1.id, attendee2.id],
      );

      // Deleting organizer sets events.organizerId to NULL without deleting events.
      await source.query(`DELETE FROM "organizers" WHERE id = $1`, [
        organizer.id,
      ]);
      const survivingEvents = await source.query(
        `SELECT id, "organizerId" FROM "events" ORDER BY id ASC`,
      );
      expect(survivingEvents).toEqual([
        { id: event1.id, organizerId: null },
        { id: event2.id, organizerId: null },
      ]);

      // Deleting event1 cascades to registrations of event1, leaving event2's registration.
      await source.query(`DELETE FROM "events" WHERE id = $1`, [event1.id]);
      const regsAfterEventDelete = await source.query(
        `SELECT "eventId", "attendeeId" FROM "registrations"`,
      );
      expect(regsAfterEventDelete).toEqual([
        { eventId: event2.id, attendeeId: attendee1.id },
      ]);

      // Deleting attendee1 cascades to its remaining registration, leaving event2 intact.
      await source.query(`DELETE FROM "attendees" WHERE id = $1`, [
        attendee1.id,
      ]);
      expect(await source.query(`SELECT id FROM "registrations"`)).toEqual([]);
      expect(await source.query(`SELECT id FROM "events"`)).toEqual([
        { id: event2.id },
      ]);
    });
  }, 30000);

  it('normaliza roles existentes y preserva perfiles, eventos e inscripciones al migrar a Etapa 3', async () => {
    await withTempDatabase(async ({ openDataSource }) => {
      // Phase 1: apply only stage 1 & 2 migrations and insert legacy data.
      const legacySource = await openDataSource([
        InitialSchema1710000001000,
        CreateUsersTable1710000002000,
      ]);
      await legacySource.runMigrations();

      const [userStandard] = await legacySource.query(
        `INSERT INTO "users" ("name", "email", "password", "role")
         VALUES ('Regular', 'regular@test.com', 'hash1', 'user') RETURNING id`,
      );
      const [userLegacyAdmin] = await legacySource.query(
        `INSERT INTO "users" ("name", "email", "password", "role")
         VALUES ('Legacy Admin', 'admin@test.com', 'hash2', 'admin') RETURNING id`,
      );
      const [userLegacyCustom] = await legacySource.query(
        `INSERT INTO "users" ("name", "email", "password", "role")
         VALUES ('Legacy Mod', 'mod@test.com', 'hash3', 'moderator') RETURNING id`,
      );

      const [organizer] = await legacySource.query(
        `INSERT INTO "organizers" ("name", "email") VALUES ('Org Legado', 'org@test.com') RETURNING id`,
      );
      const [event] = await legacySource.query(
        `INSERT INTO "events" ("name", "description", "date", "location", "capacity", "organizerId")
         VALUES ('Evento Legado', 'Desc', '2027-07-01T12:00:00Z', 'Sala', 40, $1) RETURNING id`,
        [organizer.id],
      );
      const [attendee] = await legacySource.query(
        `INSERT INTO "attendees" ("name", "email") VALUES ('Asistente Legado', 'asis@test.com') RETURNING id`,
      );
      const [registration] = await legacySource.query(
        `INSERT INTO "registrations" ("eventId", "attendeeId") VALUES ($1, $2) RETURNING id`,
        [event.id, attendee.id],
      );
      await legacySource.destroy();

      // Phase 2: apply pending stage 3 migration.
      const upgradedSource = await openDataSource();
      const newlyExecuted = await upgradedSource.runMigrations();
      expect(newlyExecuted.map((m) => m.name)).toEqual([
        'AddRolesAndOwnership1710000003000',
      ]);

      const usersAfterUpgrade = await upgradedSource.query(
        `SELECT id, name, email, role FROM "users" ORDER BY id ASC`,
      );
      expect(usersAfterUpgrade).toEqual([
        {
          id: userStandard.id,
          name: 'Regular',
          email: 'regular@test.com',
          role: 'user',
        },
        {
          id: userLegacyAdmin.id,
          name: 'Legacy Admin',
          email: 'admin@test.com',
          role: 'user',
        },
        {
          id: userLegacyCustom.id,
          name: 'Legacy Mod',
          email: 'mod@test.com',
          role: 'user',
        },
      ]);

      const [preservedOrganizer] = await upgradedSource.query(
        `SELECT id, name, "userId" FROM "organizers" WHERE id = $1`,
        [organizer.id],
      );
      expect(preservedOrganizer).toEqual({
        id: organizer.id,
        name: 'Org Legado',
        userId: null,
      });

      const [preservedAttendee] = await upgradedSource.query(
        `SELECT id, name, "userId" FROM "attendees" WHERE id = $1`,
        [attendee.id],
      );
      expect(preservedAttendee).toEqual({
        id: attendee.id,
        name: 'Asistente Legado',
        userId: null,
      });

      expect(
        await upgradedSource.query(
          `SELECT id, "organizerId" FROM "events" WHERE id = $1`,
          [event.id],
        ),
      ).toEqual([{ id: event.id, organizerId: organizer.id }]);

      expect(
        await upgradedSource.query(
          `SELECT id, "eventId", "attendeeId" FROM "registrations" WHERE id = $1`,
          [registration.id],
        ),
      ).toEqual([
        { id: registration.id, eventId: event.id, attendeeId: attendee.id },
      ]);
    });
  }, 30000);

  it('valida CHK_users_role, unicidad y SET NULL de userId y permite revertir AddRolesAndOwnership sin perder datos', async () => {
    await withTempDatabase(async ({ openDataSource }) => {
      const source = await openDataSource();
      await source.runMigrations();

      const [user1] = await source.query(
        `INSERT INTO "users" ("name", "email", "password", "role")
         VALUES ('U1', 'u1@test.com', 'h1', 'user') RETURNING id`,
      );
      const [user2] = await source.query(
        `INSERT INTO "users" ("name", "email", "password", "role")
         VALUES ('U2', 'u2@test.com', 'h2', 'admin') RETURNING id`,
      );

      // Invalid roles rejected by CHK_users_role
      await expectPgErrorCode(
        source.query(
          `INSERT INTO "users" ("name", "email", "password", "role")
           VALUES ('Bad', 'bad@test.com', 'h3', 'superadmin')`,
        ),
        '23514',
      );
      await expectPgErrorCode(
        source.query(
          `UPDATE "users" SET role = 'organizer' WHERE id = $1`,
          [user1.id],
        ),
        '23514',
      );

      // Same user can own one organizer and one attendee; multiple NULL userIds are allowed.
      const [org1] = await source.query(
        `INSERT INTO "organizers" ("name", "email", "userId") VALUES ('Org U1', 'orgu1@test.com', $1) RETURNING id`,
        [user1.id],
      );
      await source.query(
        `INSERT INTO "organizers" ("name", "email", "userId") VALUES ('Org Sin 1', 'orgsin1@test.com', NULL)`,
      );
      await source.query(
        `INSERT INTO "organizers" ("name", "email", "userId") VALUES ('Org Sin 2', 'orgsin2@test.com', NULL)`,
      );
      const [att1] = await source.query(
        `INSERT INTO "attendees" ("name", "email", "userId") VALUES ('Att U1', 'attu1@test.com', $1) RETURNING id`,
        [user1.id],
      );
      await source.query(
        `INSERT INTO "attendees" ("name", "email", "userId") VALUES ('Att Sin 1', 'attsin1@test.com', NULL)`,
      );
      await source.query(
        `INSERT INTO "attendees" ("name", "email", "userId") VALUES ('Att Sin 2', 'attsin2@test.com', NULL)`,
      );

      // Duplicate userId rejected on organizers and attendees.
      await expectPgErrorCode(
        source.query(
          `INSERT INTO "organizers" ("name", "email", "userId") VALUES ('Org Dup', 'orgdup@test.com', $1)`,
          [user1.id],
        ),
        '23505',
      );
      await expectPgErrorCode(
        source.query(
          `INSERT INTO "attendees" ("name", "email", "userId") VALUES ('Att Dup', 'attdup@test.com', $1)`,
          [user1.id],
        ),
        '23505',
      );

      // Non-existent userId rejected by FK.
      await expectPgErrorCode(
        source.query(
          `INSERT INTO "organizers" ("name", "email", "userId") VALUES ('Org Ghost', 'ghost@test.com', 999999)`,
        ),
        '23503',
      );
      await expectPgErrorCode(
        source.query(
          `INSERT INTO "attendees" ("name", "email", "userId") VALUES ('Att Ghost', 'ghostatt@test.com', 999999)`,
        ),
        '23503',
      );

      // Deleting user1 sets userId = NULL on its organizer and attendee.
      await source.query(`DELETE FROM "users" WHERE id = $1`, [user1.id]);
      expect(
        await source.query(
          `SELECT id, "userId" FROM "organizers" WHERE id = $1`,
          [org1.id],
        ),
      ).toEqual([{ id: org1.id, userId: null }]);
      expect(
        await source.query(
          `SELECT id, "userId" FROM "attendees" WHERE id = $1`,
          [att1.id],
        ),
      ).toEqual([{ id: att1.id, userId: null }]);

      // Revert AddRolesAndOwnership: drops columns/constraints while preserving existing rows.
      await source.undoLastMigration();
      expect(
        await source.query(`SELECT id, role FROM "users" WHERE id = $1`, [
          user2.id,
        ]),
      ).toEqual([{ id: user2.id, role: 'admin' }]);
      expect(
        await source.query(`SELECT id FROM "organizers" WHERE id = $1`, [
          org1.id,
        ]),
      ).toEqual([{ id: org1.id }]);
      expect(
        await source.query(`SELECT id FROM "attendees" WHERE id = $1`, [
          att1.id,
        ]),
      ).toEqual([{ id: att1.id }]);

      // Without CHK_users_role, arbitrary role is accepted again, then normalized on re-run.
      const [legacyAgain] = await source.query(
        `INSERT INTO "users" ("name", "email", "password", "role")
         VALUES ('Temp', 'temp@test.com', 'h4', 'custom') RETURNING id`,
      );
      await source.runMigrations();
      const [reNormalized] = await source.query(
        `SELECT role FROM "users" WHERE id = $1`,
        [legacyAgain.id],
      );
      expect(reNormalized.role).toBe('user');
    });
  }, 30000);

  it('permite operar todas las entidades y relaciones TypeORM sobre el esquema migrado sin synchronize', async () => {
    await withTempDatabase(async ({ openDataSource }) => {
      const source = await openDataSource();
      await source.runMigrations();

      const users = source.getRepository(User);
      const organizers = source.getRepository(Organizer);
      const events = source.getRepository(Event);
      const attendees = source.getRepository(Attendee);
      const registrations = source.getRepository(Registration);

      const savedUser = await users.save(
        users.create({
          name: 'Propietario',
          email: 'owner@test.com',
          password: 'hashed-password',
          role: 'user',
        }),
      );
      const savedOrganizer = await organizers.save(
        organizers.create({
          name: 'Org Entity',
          email: 'org-entity@test.com',
          userId: savedUser.id,
        }),
      );
      const savedEvent = await events.save(
        events.create({
          name: 'Evento Entity',
          description: 'Verificación TypeORM',
          date: new Date('2027-08-15T18:00:00.000Z'),
          location: 'Paraninfo',
          capacity: 150,
          organizerId: savedOrganizer.id,
        }),
      );
      const savedAttendee = await attendees.save(
        attendees.create({
          name: 'Asistente Entity',
          email: 'att-entity@test.com',
          phone: '0999999999',
          userId: savedUser.id,
        }),
      );
      const savedRegistration = await registrations.save(
        registrations.create({
          eventId: savedEvent.id,
          attendeeId: savedAttendee.id,
        }),
      );

      expect(savedRegistration.status).toBe('registered');

      const loadedOrganizer = await organizers.findOne({
        where: { id: savedOrganizer.id },
        relations: { user: true, events: true },
      });
      expect(loadedOrganizer.user.id).toBe(savedUser.id);
      expect(loadedOrganizer.events.map((e) => e.id)).toEqual([savedEvent.id]);

      const loadedRegistration = await registrations.findOne({
        where: { id: savedRegistration.id },
        relations: { event: true, attendee: true },
      });
      expect(loadedRegistration.event.id).toBe(savedEvent.id);
      expect(loadedRegistration.attendee.id).toBe(savedAttendee.id);
    });
  }, 30000);
});
