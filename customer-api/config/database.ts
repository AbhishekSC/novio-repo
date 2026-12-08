/**
 * Config source: https://git.io/JesV9
 *
 * Feel free to let us know via PR, if you find something broken in this config
 * file.
 */

import Env from '@ioc:Adonis/Core/Env';
import type { DatabaseConfig } from '@ioc:Adonis/Lucid/Database';
import Utils from 'App/Utils/Utils';
import Application from '@ioc:Adonis/Core/Application';

const databaseConfig: DatabaseConfig = {
  /*
  |--------------------------------------------------------------------------
  | Connection
  |--------------------------------------------------------------------------
  |
  | The primary connection for making database queries across the application
  | You can use any key from the `connections` object defined in this same
  | file.
  |
  */
  connection: Env.get('DB_CONNECTION'),

  connections: {
    /*
    |--------------------------------------------------------------------------
    | PostgreSQL config
    |--------------------------------------------------------------------------
    |
    | Configuration for PostgreSQL database. Make sure to install the driver
    | from npm when using this connection
    |
    | npm i pg
    |
    */
    pg: {
      client: 'pg',
      connection: {
        host: Env.get('DB_HOST'),
        port: Env.get('DB_PORT'),
        user: Env.get('DB_USER'),
        password: Env.get('DB_PASSWORD', ''),
        database: Env.get('DB_NAME'),
      },
      migrations: {
        naturalSort: true,
      },
      healthCheck: false,
      debug: !Utils.isProduction(),
    },
    pg_read: {
      client: 'pg',
      connection: {
        host: Env.get('READ_DB_HOST', '127.0.0.1'),
        port: Env.get('READ_DB_PORT', 5432),
        user: Env.get('READ_DB_USER'),
        password: Env.get('READ_DB_PASSWORD'),
        database: Env.get('READ_DB_NAME'),
      },

      healthCheck: true,
      migrations: {
        tableName: 'tbl_adonis_schema',
        disableRollbacksInProduction: true,
      },
      debug: !Utils.isProduction(),
    },
    iob: {
      client: 'pg',
      connection: {
        host: Env.get('IOB_DB_HOST'),
        port: Env.get('IOB_DB_PORT'),
        user: Env.get('IOB_DB_USER'),
        password: Env.get('IOB_DB_PASSWORD'),
        database: Env.get('IOB_DB_NAME'),
      },
      migrations: {
        naturalSort: true,
        paths: [Application.appRoot + '/database/iob/migrations'],
      },
      healthCheck: false,
      debug: !Utils.isProduction(),
    },
  },
};

export default databaseConfig;
