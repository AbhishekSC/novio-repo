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
  APP_NAME: Env.schema.string(),
  PROJECT_NAME: Env.schema.string(),

  // Database
  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.secret(),
  DB_NAME: Env.schema.string(),

  KAFKA_CLIENT_ID: Env.schema.string(),
  KAFKA_BROKER_LIST: Env.schema.string(),

  CLEVERTAP_ACCOUNT_ID: Env.schema.string(),
  CLEVERTAP_PASSCODE: Env.schema.string(),

  MIXPANEL_PROJECT_ID: Env.schema.number(),
  MIXPANEL_USERNAME: Env.schema.string(),

  // SMS
  SMS_PROVIDER: Env.schema.enum.optional(['KALEYRA', 'MSG91'] as const),
  KALEYRA_BASE_URL: Env.schema.string.optional(),
  KALEYRA_SMS_SENDER_ID: Env.schema.string.optional(),
  KALEYRA_SECURITY_IDENTIFIER: Env.schema.string.optional(),
  KALEYRA_SMS_KEY: Env.schema.string.optional(),
  MSG91_BASE_URL: Env.schema.string.optional(),
  MSG91_SMS_SENDER_ID: Env.schema.string.optional(),
  MSG91_SMS_KEY: Env.schema.string.optional(),
  SMS_HTTP_TIMEOUT_MS: Env.schema.number.optional(),
  CHECK_SMS_ALLOW_LIST: Env.schema.boolean.optional(),
  SMS_ALLOW_LIST: Env.schema.string.optional(),

  // WhatsApp (WABA)
  WHATSAPP_BASE_URL: Env.schema.string.optional(),
  WHATSAPP_OPTIN_BASE_URL: Env.schema.string.optional(),
  WHATSAPP_ACCESS_KEY: Env.schema.string.optional(),
  WHATSAPP_HTTP_TIMEOUT_MS: Env.schema.number.optional(),
  WHATSAPP_SOURCE_NUMBER: Env.schema.string.optional(),
  WHATSAPP_CHANNEL: Env.schema.string.optional(),
  WHATSAPP_VERSION: Env.schema.string.optional(),

  // Email (SMTP / SES-over-SMTP)
  MAIL_FROM_ADDRESS: Env.schema.string.optional(),
  MAIL_FROM_NAME: Env.schema.string.optional(),
  SMTP_HOST: Env.schema.string.optional(),
  SMTP_PORT: Env.schema.number.optional(),
  SMTP_USER: Env.schema.string.optional(),
  SMTP_PASSWORD: Env.schema.string.optional(),
  SMTP_SECURE: Env.schema.boolean.optional(),
  CHECK_EMAIL_ALLOW_LIST: Env.schema.boolean.optional(),
  EMAIL_ALLOW_LIST: Env.schema.string.optional(),
  APP_VERSION: Env.schema.string(),
  APP_ENV: Env.schema.string(),
  OTEL_EXPORTER_OTLP_ENDPOINT: Env.schema.string(),
  OTEL_EXPORTER_OTLP_HEADERS: Env.schema.string.optional(),
});
