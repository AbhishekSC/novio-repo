import env from '#start/env';
import { defineConfig } from '@adonisjs/lucid';

const dbConfig = defineConfig({
  connection: 'postgres',
  connections: {
    postgres: {
      client: 'pg',
      connection: {
        host: env.get('DB_HOST'),
        port: env.get('DB_PORT'),
        user: env.get('DB_USER'),
        password: env.get('DB_PASSWORD').release(),
        database: env.get('DB_NAME'),
      },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
        tableName: 'tbl_adonis_schema',
        disableTransactions: false,
        disableRollbacksInProduction: true,
      },
      schemaGeneration: {
        enabled: false,
      },
    },
  },
});

export default dbConfig;
