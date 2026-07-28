import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { dataSourceOptions } from './data-source';
import { AddUniquePayoutBookingIndex1785192714645 } from './migrations/1785192714645-AddUniquePayoutBookingIndex';

/**
 * PHASE 90-A.5 — Infrastructure de migrations TypeORM.
 *
 * Validations SANS connexion base : forme du DataSource, présence réelle des
 * entités et migrations, scripts package.json, et logique up()/down() de la
 * migration (garde-fou doublons + index unique).
 */
describe('DataSource de migration', () => {
  it('est configuré pour PostgreSQL, sans synchronize, avec une table de migrations', () => {
    expect(dataSourceOptions.type).toBe('postgres');
    // synchronize DOIT être désactivé : les migrations pilotent le schéma.
    expect((dataSourceOptions as { synchronize?: boolean }).synchronize).toBe(
      false,
    );
    expect(
      (dataSourceOptions as { migrationsTableName?: string })
        .migrationsTableName,
    ).toBe('typeorm_migrations');
  });

  it('charge les entités et les migrations par glob depuis les bons dossiers', () => {
    const entities = dataSourceOptions.entities as string[];
    const migrations = dataSourceOptions.migrations as string[];

    expect(Array.isArray(entities)).toBe(true);
    expect(entities[0]).toContain(join('entities'));
    expect(entities[0]).toMatch(/\*\.entity\.\{ts,js\}$/);

    expect(Array.isArray(migrations)).toBe(true);
    expect(migrations[0]).toContain(join('migrations'));
  });

  it('pointe vers des entités réellement présentes (dont payout-transactions)', () => {
    const entitiesDir = join(__dirname, 'entities');
    expect(existsSync(entitiesDir)).toBe(true);

    const entityFiles = readdirSync(entitiesDir).filter((f) =>
      f.endsWith('.entity.ts'),
    );
    expect(entityFiles.length).toBeGreaterThan(0);
    expect(entityFiles).toContain('payout-transactions.entity.ts');
  });

  it('pointe vers un dossier de migrations contenant la migration d’index unique', () => {
    const migrationsDir = join(__dirname, 'migrations');
    expect(existsSync(migrationsDir)).toBe(true);

    const migrationFiles = readdirSync(migrationsDir).filter(
      (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'),
    );
    expect(
      migrationFiles.some((f) => f.includes('AddUniquePayoutBookingIndex')),
    ).toBe(true);
  });
});

describe('Scripts package.json de migration', () => {
  const pkg = JSON.parse(
    readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8'),
  ) as { scripts: Record<string, string> };

  it('expose les 5 commandes de migration + le raccourci typeorm', () => {
    const scripts = pkg.scripts;
    expect(scripts['typeorm']).toBeDefined();
    expect(scripts['migration:generate']).toBeDefined();
    expect(scripts['migration:create']).toBeDefined();
    expect(scripts['migration:run']).toBeDefined();
    expect(scripts['migration:revert']).toBeDefined();
    expect(scripts['migration:show']).toBeDefined();
  });

  it('référence le DataSource dédié pour les commandes qui en ont besoin', () => {
    const scripts = pkg.scripts;
    for (const key of ['migration:run', 'migration:revert', 'migration:show']) {
      expect(scripts[key]).toContain('data-source.ts');
    }
  });
});

describe('Migration AddUniquePayoutBookingIndex', () => {
  const INDEX = 'UQ_payout_transactions_booking';

  function buildRunner(duplicateRows: unknown[]) {
    const query = jest.fn();
    // 1er appel = SELECT doublons ; 2e appel = CREATE INDEX.
    query.mockResolvedValueOnce(duplicateRows).mockResolvedValue([]);
    return { query } as unknown as import('typeorm').QueryRunner & {
      query: jest.Mock;
    };
  }

  it('up() crée l’index unique lorsqu’il n’y a aucun doublon', async () => {
    const migration = new AddUniquePayoutBookingIndex1785192714645();
    const runner = buildRunner([]);

    await migration.up(runner);

    const createCall = (runner.query as jest.Mock).mock.calls.find((c) =>
      String(c[0]).includes('CREATE UNIQUE INDEX'),
    );
    expect(createCall).toBeDefined();
    expect(String(createCall![0])).toContain(INDEX);
    expect(String(createCall![0])).toContain('"payout_transactions"');
  });

  it('up() ÉCHOUE et ne crée aucun index si des doublons existent', async () => {
    const migration = new AddUniquePayoutBookingIndex1785192714645();
    const runner = buildRunner([{ bookingId: 'b1', count: '2' }]);

    await expect(migration.up(runner)).rejects.toThrow(/doublon|bookingId/i);

    // Seul le SELECT de contrôle a été exécuté : aucune écriture de schéma,
    // aucune donnée touchée.
    const calls = (runner.query as jest.Mock).mock.calls;
    expect(calls).toHaveLength(1);
    expect(String(calls[0][0])).toContain('COUNT(*)');
    expect(
      calls.some((c) => String(c[0]).includes('CREATE')),
    ).toBe(false);
  });

  it('down() supprime l’index', async () => {
    const migration = new AddUniquePayoutBookingIndex1785192714645();
    const query = jest.fn().mockResolvedValue([]);
    const runner = { query } as unknown as import('typeorm').QueryRunner;

    await migration.down(runner);

    expect(query).toHaveBeenCalledTimes(1);
    expect(String(query.mock.calls[0][0])).toContain('DROP INDEX');
    expect(String(query.mock.calls[0][0])).toContain(INDEX);
  });
});
