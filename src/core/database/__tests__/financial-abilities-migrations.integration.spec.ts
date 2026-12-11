import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { runSeeders } from '@core/database/seeds/run-seeders';
import { seeders } from '@core/database/seeds/seeders';
import {
  ABILITY_CATALOG,
  FINANCIAL_SUBJECTS,
  ROLE_ABILITY_GRANTS,
} from '@modules/authorization/domain/catalog/ability-catalog';
import { RoleEnum } from '@modules/authorization/domain/enums/role.enum';
import { abilityPairKey } from '@shared/domain/authorization/ability-pair-key';
import { Action } from '@shared/domain/enums/action.enum';
import { readConnection } from '@test/support/postgres/connection-handoff';
import { createSchemaDataSource } from '@test/support/postgres/lifecycle';

const SUBJECTS_MIGRATION = 1796999433031;
const GRANT_MIGRATION = 1796999542279;
const MIGRATIONS_DIRECTORY = join(__dirname, '..', 'migrations');

// The catalog before the financial subjects existed, as it is in production.
const PREVIOUS_SUBJECTS = ['USER', 'ROLE', 'ABILITY'];

const PREVIOUS_CATALOG = PREVIOUS_SUBJECTS.flatMap((subject) =>
  Object.values(Action).map((action) => `${action}:${subject}`),
).sort();

const FINANCIAL_PAIRS = FINANCIAL_SUBJECTS.flatMap((subject) =>
  Object.values(Action).map((action) => abilityPairKey({ action, subject })),
).sort();

// Later migrations are excluded so `undoLastMigration` always reverts the
// ability ones and the applied list stays stable as new migrations land.
function migrationFiles(includes: (timestamp: number) => boolean): string[] {
  return readdirSync(MIGRATIONS_DIRECTORY)
    .filter(
      (file) => file.endsWith('.ts') && includes(Number.parseInt(file, 10)),
    )
    .map((file) => join(MIGRATIONS_DIRECTORY, file));
}

describe('Financial abilities migrations (integration)', () => {
  let administration: DataSource;
  let database: DataSource;
  let databaseName: string;

  beforeAll(async () => {
    administration = createSchemaDataSource(readConnection());
    await administration.initialize();
  });

  beforeEach(async () => {
    databaseName = `financial_abilities_${randomUUID().replaceAll('-', '')}`;
    await administration.query(`CREATE DATABASE "${databaseName}"`);
  });

  afterEach(async () => {
    if (database?.isInitialized) {
      await database.destroy();
    }

    await administration.query(`DROP DATABASE "${databaseName}"`);
  });

  afterAll(async () => {
    await administration.destroy();
  });

  function dataSourceWith(
    includes: (timestamp: number) => boolean,
  ): DataSource {
    const configured = createSchemaDataSource({
      ...readConnection(),
      database: databaseName,
    });

    return new DataSource({
      ...configured.options,
      migrations: migrationFiles(includes),
    });
  }

  async function openPreviousRelease(userGrants: string[]): Promise<void> {
    const baseline = dataSourceWith(
      (timestamp) => timestamp < SUBJECTS_MIGRATION,
    );

    await baseline.initialize();
    await baseline.runMigrations({ transaction: 'all' });
    await seedPreviousAuthorization(baseline, userGrants);
    await baseline.destroy();

    database = dataSourceWith((timestamp) => timestamp <= GRANT_MIGRATION);
    await database.initialize();
  }

  async function grantsOf(role: RoleEnum): Promise<string[]> {
    const rows: Array<{ pair: string }> = await database.query(
      `SELECT a.action || ':' || a.subject AS pair
       FROM role_abilities ra
       JOIN roles r ON r.id = ra.role_id
       JOIN abilities a ON a.id = ra.ability_id
       WHERE r.name = $1`,
      [role],
    );

    return rows.map(({ pair }) => pair).sort();
  }

  async function revoke(role: RoleEnum, pair: string): Promise<void> {
    const [action, subject] = pair.split(':');

    await database.query(
      `DELETE FROM role_abilities
       WHERE role_id = (SELECT id FROM roles WHERE name = $1)
         AND ability_id = (SELECT id FROM abilities WHERE action = $2 AND subject = $3)`,
      [role, action, subject],
    );
  }

  it('grants every financial ability to the existing USER role exactly once', async () => {
    await openPreviousRelease(['READ:USER']);

    const applied = await database.runMigrations({ transaction: 'all' });

    expect(applied.map((migration) => migration.timestamp)).toEqual([
      SUBJECTS_MIGRATION,
      GRANT_MIGRATION,
    ]);
    expect(FINANCIAL_PAIRS).toHaveLength(32);
    expect(await grantsOf(RoleEnum.USER)).toEqual(
      ['READ:USER', ...FINANCIAL_PAIRS].sort(),
    );
    expect(await grantsOf(RoleEnum.ADMIN)).toEqual(PREVIOUS_CATALOG);
    expect(await database.runMigrations({ transaction: 'all' })).toEqual([]);
  });

  it('grants the financial abilities without restoring a USER grant revoked before the release', async () => {
    await openPreviousRelease([]);

    await database.runMigrations({ transaction: 'all' });

    expect(await grantsOf(RoleEnum.USER)).toEqual(FINANCIAL_PAIRS);
  });

  it('never restores a grant revoked after the release, while the seeds top up ADMIN', async () => {
    await openPreviousRelease(['READ:USER']);
    await database.runMigrations({ transaction: 'all' });

    await revoke(RoleEnum.USER, 'CREATE:ACCOUNT');
    await runSeeders(database, seeders);
    await database.runMigrations({ transaction: 'all' });
    await runSeeders(database, seeders);

    expect(await grantsOf(RoleEnum.USER)).toEqual(
      ['READ:USER', ...FINANCIAL_PAIRS]
        .filter((pair) => pair !== 'CREATE:ACCOUNT')
        .sort(),
    );
    expect(await grantsOf(RoleEnum.ADMIN)).toEqual(
      ABILITY_CATALOG.map(abilityPairKey).sort(),
    );
  });

  it('gives a fresh database the default grants through the seeds', async () => {
    database = dataSourceWith((timestamp) => timestamp <= GRANT_MIGRATION);
    await database.initialize();

    await database.runMigrations({ transaction: 'all' });

    expect(
      await database.query('SELECT count(*)::int AS count FROM roles'),
    ).toEqual([{ count: 0 }]);

    await runSeeders(database, seeders);

    expect(await grantsOf(RoleEnum.USER)).toEqual(
      ROLE_ABILITY_GRANTS[RoleEnum.USER].map(abilityPairKey).sort(),
    );
    expect(await grantsOf(RoleEnum.ADMIN)).toEqual(
      ABILITY_CATALOG.map(abilityPairKey).sort(),
    );
  });

  it('reverts to the previous catalog and reapplies', async () => {
    await openPreviousRelease(['READ:USER']);
    await database.runMigrations({ transaction: 'all' });

    await database.undoLastMigration({ transaction: 'all' });
    await database.undoLastMigration({ transaction: 'all' });

    expect(
      await database.query(
        'SELECT enum_range(NULL::abilities_subject_enum)::text[] AS subjects',
      ),
    ).toEqual([{ subjects: PREVIOUS_SUBJECTS }]);
    expect(await grantsOf(RoleEnum.USER)).toEqual(['READ:USER']);
    expect(await grantsOf(RoleEnum.ADMIN)).toEqual(PREVIOUS_CATALOG);

    await database.runMigrations({ transaction: 'all' });

    expect(await grantsOf(RoleEnum.USER)).toEqual(
      ['READ:USER', ...FINANCIAL_PAIRS].sort(),
    );
  });
});

async function seedPreviousAuthorization(
  database: DataSource,
  userGrants: string[],
): Promise<void> {
  for (const pair of PREVIOUS_CATALOG) {
    const [action, subject] = pair.split(':');

    await database.query(
      'INSERT INTO abilities (action, subject) VALUES ($1, $2)',
      [action, subject],
    );
  }

  await database.query(
    `INSERT INTO roles (name) VALUES ('${RoleEnum.ADMIN}'), ('${RoleEnum.USER}')`,
  );
  await database.query(
    `INSERT INTO role_abilities (role_id, ability_id)
     SELECT r.id, a.id FROM roles r, abilities a WHERE r.name = $1`,
    [RoleEnum.ADMIN],
  );

  for (const pair of userGrants) {
    const [action, subject] = pair.split(':');

    await database.query(
      `INSERT INTO role_abilities (role_id, ability_id)
       SELECT r.id, a.id FROM roles r, abilities a
       WHERE r.name = $1 AND a.action = $2 AND a.subject = $3`,
      [RoleEnum.USER, action, subject],
    );
  }
}
