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
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),
  PROJECT_NAME: Env.schema.string(),

  APP_KEY: Env.schema.secret(),
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  // Database
  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.secret(),
  DB_NAME: Env.schema.string(),

  KAFKA_CLIENT_ID: Env.schema.string(),
  KAFKA_BROKER_LIST: Env.schema.string(),

  // New Relic
  NEW_RELIC_LICENSE_KEY: Env.schema.string(),
  NEW_RELIC_APP_NAME: Env.schema.string(),
  NEW_RELIC_APM_LICENSE_KEY: Env.schema.string(),

  OLIVE_AES_KEY: Env.schema.string(),
  OLIVE_SSL_KEY: Env.schema.string(),
  OLIVE_MERCHANT_ID: Env.schema.string(),
  OLIVE_MERCHANT_CHANNEL_ID: Env.schema.string(),
  OLIVE_SUB_MERCHANT_ID: Env.schema.string(),
  OLIVE_MCC_CODE: Env.schema.string(),
});
