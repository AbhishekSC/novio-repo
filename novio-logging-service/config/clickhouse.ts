import { defineConfig } from 'adonisjs-clickhouse';
import env from '#start/env';

const clickhouseConfig = defineConfig({
  connection: 'primary',

  connections: {
    primary: {
      application: 'novio-logging-service',
      url: env.get('CLICKHOUSE_URL'),
      username: env.get('CLICKHOUSE_USER'),
      password: env.get('CLICKHOUSE_PASSWORD', ''),
      database: env.get('CLICKHOUSE_DB'),
      clickhouse_settings: {
        async_insert: 0,
      },
      compression: { request: false, response: true },
      request_timeout: 30_000,
      debug: false,

      migrations: {
        paths: ['database/migrations'],
        disableRollbacksInProduction: true,
        naturalSort: true,
      },

      seeders: {
        paths: ['database/seeders'],
      },
    },
  },
});

export default clickhouseConfig;
