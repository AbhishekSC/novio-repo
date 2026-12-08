/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
*/

import { Env } from '@adonisjs/core/env';

export default await Env.create(new URL('../', import.meta.url), {
  // Node
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  // App
  APP_KEY: Env.schema.secret(),
  APP_URL: Env.schema.string({ format: 'url', tld: false }),

  KAFKA_CLIENT_ID: Env.schema.string(),
  KAFKA_BROKER_LIST: Env.schema.string(),

  // New Relic
  NEW_RELIC_LICENSE_KEY: Env.schema.string(),
  NEW_RELIC_APM_APP_NAME: Env.schema.string(),
  NEW_RELIC_APM_LICENSE_KEY: Env.schema.string(),

  // ClickHouse
  CLICKHOUSE_URL: Env.schema.string({ format: 'url', tld: false }),
  CLICKHOUSE_USER: Env.schema.string(),
  CLICKHOUSE_PASSWORD: Env.schema.string.optional(),
  CLICKHOUSE_DB: Env.schema.string(),
});
