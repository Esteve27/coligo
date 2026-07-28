import 'reflect-metadata';
import { join } from 'path';
import { DataSource, DataSourceOptions } from 'typeorm';

// Charge le .env local (dev/staging) si dotenv est disponible. En production,
// DATABASE_URL provient de l'environnement du conteneur : aucune dépendance
// dure n'est requise, et aucun fichier .env réel n'est modifié ici.
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('dotenv').config();
} catch {
  // dotenv non installé : DATABASE_URL doit alors être fourni via l'environnement.
}

/**
 * DataSource dédié aux MIGRATIONS TypeORM (CLI), distinct de la configuration
 * runtime de Nest (`TypeOrmModule.forRoot` dans app.module.ts).
 *
 * Différences volontaires avec le runtime :
 *  - `synchronize: false` — une migration ne doit jamais laisser TypeORM
 *    modifier le schéma tout seul ; c'est tout l'intérêt des migrations ;
 *  - `entities` / `migrations` chargés par glob depuis ce dossier, en `.ts`
 *    (exécution via ts-node) comme en `.js` (exécution sur le build `dist/`).
 *
 * La chaîne de connexion reste `DATABASE_URL`, identique au runtime.
 */
export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [join(__dirname, 'entities', '*.entity.{ts,js}')],
  migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
  migrationsTableName: 'typeorm_migrations',
  synchronize: false,
};

const dataSource = new DataSource(dataSourceOptions);

export default dataSource;
