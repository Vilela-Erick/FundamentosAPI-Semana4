import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRolesAndOwnership1710000003000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // Older write endpoints allowed clients to choose their role.
    await queryRunner.query(
      "UPDATE users SET role = 'user' WHERE role <> 'user'",
    );
    await queryRunner.query(`
      ALTER TABLE users ADD CONSTRAINT "CHK_users_role" CHECK (role IN ('user', 'admin'))
    `);
    for (const table of ['organizers', 'attendees']) {
      await queryRunner.query(`
        ALTER TABLE "${table}"
        ADD COLUMN "userId" integer UNIQUE,
        ADD CONSTRAINT "FK_${table}_user" FOREIGN KEY ("userId")
          REFERENCES users (id) ON DELETE SET NULL
      `);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['attendees', 'organizers']) {
      await queryRunner.query(`ALTER TABLE "${table}" DROP COLUMN "userId"`);
    }
    await queryRunner.query(
      'ALTER TABLE users DROP CONSTRAINT "CHK_users_role"',
    );
  }
}
