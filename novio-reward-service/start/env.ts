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

  // Internal service-to-service auth (customer-api -> reward-service HTTP calls)
  API_KEY: Env.schema.secret(),

  // Reverse direction: reward-service -> customer-api (payment-gateway refund
  // requests only — Payment stays owned by customer-api).
  NOVIO_API_BASE_URL: Env.schema.string({ format: 'url', tld: false }),
  NOVIO_API_KEY: Env.schema.secret(),

  // OnArrival partner's shared secret — same value customer-api's
  // ON_ARRIVAL_WEBHOOK_SECRET uses, since OnArrival now calls reward-service
  // directly for these routes instead of via customer-api.
  ON_ARRIVAL_WEBHOOK_SECRET: Env.schema.secret(),

  // Outbound: reward-service -> OnArrival's own API, for payment/refund
  // status notifications (moved here from customer-api's
  // OnArrivalOutboundWebhookQueue/OnArrivalApiService).
  ON_ARRIVAL_API_BASE_URL: Env.schema.string({ format: 'url', tld: false }),
  ON_ARRIVAL_API_KEY: Env.schema.secret(),

  // JWT verification for OnArrival's payment/init callback — signing still
  // happens in customer-api's getToken (where the token is minted for the
  // mobile app), this only needs the public half to verify.
  ON_ARRIVAL_JWT_ISSUER: Env.schema.string(),
  ON_ARRIVAL_ORGANIZATION_ID: Env.schema.string(),
  ON_ARRIVAL_ORGANIZATION_CODE: Env.schema.string(),

  // OnArrival analytics dispatch (MixPanel/CleverTap) — duplicated from
  // customer-api's config so reward-service can fire its own OnArrival
  // webhook/notification events directly, independent of customer-api's
  // MixPanel/index.ts + CleverTap/index.ts god-class dispatchers (which stay
  // customer-api-only; see onarrival_analytics_service.ts).
  MP_USERNAME: Env.schema.string(),
  MP_PROJECT_ID: Env.schema.string(),
  CLEVERTAP_ACCOUNT_ID: Env.schema.string(),
  CLEVERTAP_PASSCODE: Env.schema.string(),

  // Session
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  // Database
  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.secret(),
  DB_DATABASE: Env.schema.string(),

  // Read database
  READ_DB_HOST: Env.schema.string({ format: 'host' }),
  READ_DB_PORT: Env.schema.number(),
  READ_DB_USER: Env.schema.string(),
  READ_DB_PASSWORD: Env.schema.secret(),
  READ_DB_DATABASE: Env.schema.string(),

  KAFKA_CLIENT_ID: Env.schema.string(),
  KAFKA_BROKER_LIST: Env.schema.string(),

  // New Relic
  NEW_RELIC_APP_NAME: Env.schema.string(),
  NEW_RELIC_LICENSE_KEY: Env.schema.string(),
  NEW_RELIC_APM_APP_NAME: Env.schema.string(),
  NEW_RELIC_APM_LICENSE_KEY: Env.schema.string(),

  REDIS_HOST: Env.schema.string({ format: 'host' }),
  REDIS_PORT: Env.schema.number(),
  REDIS_PASSWORD: Env.schema.secret.optional(),

  // EdenRed voucher-assignment API
  EDENRED_CLIENT_ID: Env.schema.string(),
  EDENRED_CLIENT_SECRET: Env.schema.secret(),
  EDENRED_GRANT_TYPE: Env.schema.string(),
  EDENRED_SCOPE: Env.schema.string(),
  EDENRED_X_CLIENT_ID: Env.schema.string(),
  EDENRED_X_CLIENT_SECRET: Env.schema.secret(),
  EDENRED_PRODUCT_ASSETS_ORDER_NUMBER: Env.schema.string(),

  // QwikCilver voucher-assignment API
  QWIKCILVER_USERNAME: Env.schema.string(),
  QWIKCILVER_PASSWORD: Env.schema.secret(),
  QWIKCILVER_CONSUMER_CLIENT_ID: Env.schema.string(),
  QWIKCILVER_CONSUMER_SECRET_KEY: Env.schema.secret(),

  // Hubble voucher-assignment API
  HUBBLE_CLIENT_ID: Env.schema.string(),
  HUBBLE_CLIENT_SECRET: Env.schema.secret(),

  // Velocity limits — defaults match customer-api's production values
  REWARDS_INDIVIDUAL_VELOCITY_HOUR_LIMIT: Env.schema.number.optional(),
  REWARDS_INDIVIDUAL_VELOCITY_DAY_LIMIT: Env.schema.number.optional(),
  REWARDS_INDIVIDUAL_VELOCITY_MONTHLY_LIMIT: Env.schema.number.optional(),
  REWARDS_PLATFROM_VELOCITY_HOUR_LIMIT: Env.schema.number.optional(),
  REWARDS_PLATFROM_VELOCITY_DAY_LIMIT: Env.schema.number.optional(),
});
