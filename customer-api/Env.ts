/*
|--------------------------------------------------------------------------
| Validating Environment Variables
|--------------------------------------------------------------------------
|
| In this file we define the rules for validating environment variables.
| By performing validation we ensure that your application is running in
| a stable environment with correct configuration values.
|
| This file is read automatically by the framework during the boot lifecycle
| and hence do not rename or move this file to a different location.
|
*/

import Env from '@ioc:Adonis/Core/Env';
import { SecuredCardRolloutRatioEnum } from 'Contracts/enums/Customer';
import { SmsProviderEnum, SimBindingServiceProviderEnum } from 'Contracts/enums/Sms';

export default Env.rules({
  HOST: Env.schema.string({ format: 'host' }),
  PORT: Env.schema.number(),
  APP_KEY: Env.schema.string(),
  APP_NAME: Env.schema.string(),
  DRIVE_DISK: Env.schema.enum(['local', 's3', 's3-admin-report'] as const),
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PROJECT_NAME: Env.schema.string(),
  CREDILIO_PROJECT_NAME: Env.schema.string(),

  POSTGRES_PASSWORD: Env.schema.string(),
  DB_CONNECTION: Env.schema.string(),
  DB_HOST: Env.schema.string(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.string(),
  DB_NAME: Env.schema.string(),

  READ_DB_HOST: Env.schema.string(),
  READ_DB_USER: Env.schema.string(),
  READ_DB_PASSWORD: Env.schema.string(),
  READ_DB_NAME: Env.schema.string(),
  READ_DB_PORT: Env.schema.number(),

  REDIS_CONNECTION: Env.schema.string(),
  REDIS_HOST: Env.schema.string({ format: 'host' }),
  REDIS_PORT: Env.schema.number(),
  REDIS_PASSWORD: Env.schema.string.optional(),

  REDIS_REPLICA_HOST: Env.schema.string.optional({ format: 'host' }),
  REDIS_REPLICA_PORT: Env.schema.number.optional(),
  REDIS_REPLICA_PASSWORD: Env.schema.string.optional(),

  NEW_RELIC_LICENSE_KEY: Env.schema.string(),
  NEW_RELIC_APM_APP_NAME: Env.schema.string(),
  NEW_RELIC_APM_LICENSE_KEY: Env.schema.string(),

  CLEVERTAP_ACCOUNT_ID: Env.schema.string(),
  CLEVERTAP_PASSCODE: Env.schema.string(),
  CLEVERTAP_WEBHOOK_API_TOKEN: Env.schema.string(),

  CLEVERTAP_SBM_ACCOUNT_ID: Env.schema.string(),
  CLEVERTAP_SBM_PASSCODE: Env.schema.string(),
  CLEVERTAP_SBM_WEBHOOK_API_TOKEN: Env.schema.string(),

  REGISTRATION_AUTH_TOKEN_EXPIRY_DAYS: Env.schema.number(),
  AUTH_TOKEN_EXPIRY_DAYS: Env.schema.number(),
  ADMIN_AUTH_TOKEN_EXPIRY_HOURS: Env.schema.number(),

  MAX_CONCURRENT_SESSIONS_EXTERNAL_CALL_CENTER: Env.schema.number(),
  MAX_CONCURRENT_SESSIONS_DEFAULT: Env.schema.number(),

  EXTERNAL_CALL_CENTER_ALLOWED_IPS: Env.schema.string(),

  OTP_REQUEST_LIMIT: Env.schema.number(),

  DISABLE_AUDIT_LOG: Env.schema.boolean(),

  SMS_PROVIDER: Env.schema.enum(Object.values(SmsProviderEnum)),
  KALEYRA_SMS_SENDER_ID: Env.schema.string(),
  KALEYRA_SECURITY_IDENTIFIER: Env.schema.string(),
  KALEYRA_SMS_KEY: Env.schema.string(),
  MSG91_SMS_SENDER_ID: Env.schema.string(),
  MSG91_SMS_KEY: Env.schema.string(),

  KAFKA_CLIENT_ID: Env.schema.string(),
  KAFKA_BROKER_LIST: Env.schema.string(),
  KAFKAJS_NO_PARTITIONER_WARNING: Env.schema.number(),

  SMTP_HOST: Env.schema.string({ format: 'host' }),
  SMTP_PORT: Env.schema.number(),
  SMTP_USER: Env.schema.string(),
  SMTP_PASSWORD: Env.schema.string(),
  CHECK_EMAIL_ALLOW_LIST: Env.schema.boolean(),

  SES_ACCESS_KEY: Env.schema.string(),
  SES_ACCESS_SECRET: Env.schema.string(),
  SES_REGION: Env.schema.string(),

  SIGNZY_USERNAME: Env.schema.string(),
  SIGNZY_PASSWORD: Env.schema.string(),

  WHATSAPP_ACCESS_KEY: Env.schema.string(),
  WHATSAPP_SOURCE_NUMBER: Env.schema.number(),

  SKIP_BUREAU_FLOW: Env.schema.boolean(),
  PAN_ONBOARDING_VERIFICATION_RELEASE_DATE: Env.schema.string(),
  CREDILIO_API_BASE_URL: Env.schema.string(),
  DELETE_STALE_REGISTRATION_DAYS: Env.schema.number(),

  CREDILIO_CALL_CENTER_NUMBER: Env.schema.number(),

  MTUZO_CLIENT_PASSWORD: Env.schema.string(),
  MTUZO_CLIENT_PASS_KEY: Env.schema.string(),
  MTUZO_API_KEY: Env.schema.string(),

  DEALS_MAX_DISTANCE_DIFFERENCE: Env.schema.number(),
  MAX_DEALS_PER_CARD: Env.schema.number(),

  AIRPAY_MERCHANT_ID: Env.schema.string(),
  AIRPAY_USERNAME: Env.schema.string(),
  AIRPAY_PASSWORD: Env.schema.string(),
  AIRPAY_SECRET: Env.schema.string(),

  THRIWE_API_KEY: Env.schema.string(),
  THRIWE_PROJECT_CODE: Env.schema.string(),

  AWS_S3_BUCKET: Env.schema.string(),
  AWS_S3_KEY: Env.schema.string(),
  AWS_S3_REGION: Env.schema.string.optional(),
  AWS_S3_SECRET: Env.schema.string(),
  AWS_S3_ADMIN_REPORT_BUCKET: Env.schema.string(),
  ADMIN_REPORT_CDN_URL: Env.schema.string(),
  AWS_S3_ACL: Env.schema.string(),
  CDN_BASE_URL: Env.schema.string({ format: 'url' }),

  SMS_CC_LOGIN_HASHCODE: Env.schema.string(),

  APP_BASE_URL: Env.schema.string(),

  SINGULAR_SDK_KEY: Env.schema.string(),
  SINGULAR_BUNDLE_ID: Env.schema.string(),

  CREDILIO_CUSTOMER_BASE_URL: Env.schema.string(),
  NOVIO_IN_BASE_URL: Env.schema.string(),

  SPENSE_USERNAME: Env.schema.string(),
  SPENSE_PASSWORD: Env.schema.string(),
  SPENSE_KEY_ID: Env.schema.string(),
  SPENSE_DECRYPTION_KEY: Env.schema.string(),
  SPENSE_JWT_SECRET_KEY: Env.schema.string(),

  SIM_BINDING_ENCRYPTION_KEY: Env.schema.string(),
  SIM_BINDING_SIGNATURE_PASSPHRASE: Env.schema.string(),
  SIM_BINDING_SMS_PROVIDER: Env.schema.enum(Object.values(SimBindingServiceProviderEnum)),
  KALEYRA_VIRTUAL_MOBILE_NUMBER: Env.schema.string(),
  EQUENCE_VIRTUAL_MOBILE_NUMBER: Env.schema.string(),

  FIXERA_PARTNER_KEY: Env.schema.string(),
  FIXERA_PARTNER_CODE: Env.schema.string(),
  FIXERA_PRIVATE_KEY_PASSWORD: Env.schema.string(),

  MP_PROJECT_ID: Env.schema.number(),
  MP_USERNAME: Env.schema.string(),

  SBM_SINGULAR_WEBHOOK_API_TOKEN: Env.schema.string(),
  SBM_CLEVERTAP_WEBHOOK_API_TOKEN: Env.schema.string(),

  EDENRED_CLIENT_SECRET: Env.schema.string(),
  EDENRED_GRANT_TYPE: Env.schema.string(),
  EDENRED_SCOPE: Env.schema.string(),
  EDENRED_CLIENT_ID: Env.schema.string(),
  EDENRED_X_CLIENT_ID: Env.schema.string(),
  EDENRED_X_CLIENT_SECRET: Env.schema.string(),
  QWIKCILVER_USERNAME: Env.schema.string(),
  QWIKCILVER_PASSWORD: Env.schema.string(),
  QWIKCILVER_CONSUMER_CLIENT_ID: Env.schema.string(),
  QWIKCILVER_CONSUMER_SECRET_KEY: Env.schema.string(),
  HUBBLE_CLIENT_ID: Env.schema.string(),
  HUBBLE_CLIENT_SECRET: Env.schema.string(),
  EDENRED_PRODUCT_ASSETS_ORDER_NUMBER: Env.schema.string(),

  OLIVE_SECRET_KEY: Env.schema.string(),
  OLIVE_MERCHANT_ID: Env.schema.string(),
  OLIVE_MERCHANT_CHANNEL_ID: Env.schema.string(),
  OLIVE_SUB_MERCHANT_ID: Env.schema.string(),
  OLIVE_MCC_CODE: Env.schema.string(),
  OLIVE_WEBHOOK_API_TOKEN: Env.schema.string(),
  OLIVE_AES_KEY: Env.schema.string(),
  OLIVE_SSL_KEY: Env.schema.string(),
  FCM_API_KEY: Env.schema.string(),

  REWARDS_INDIVIDUAL_VELOCITY_HOUR_LIMIT: Env.schema.number(),
  REWARDS_INDIVIDUAL_VELOCITY_DAY_LIMIT: Env.schema.number(),
  REWARDS_PLATFROM_VELOCITY_HOUR_LIMIT: Env.schema.number(),
  REWARDS_PLATFROM_VELOCITY_DAY_LIMIT: Env.schema.number(),
  REWARDS_INDIVIDUAL_VELOCITY_MONTHLY_LIMIT: Env.schema.number(),
  DCB_SPENSE_KID: Env.schema.string(),
  DCB_SPENSE_SECRET: Env.schema.string(),
  DCB_SPENSE_S2S_SECRET: Env.schema.string(),
  DCB_SPENSE_WEBHOOK_DECRYPTION_KEY: Env.schema.string(),
  DCB_SPENSE_S2S_AES_KEY: Env.schema.string(),

  GOOGLE_PLAY_INTEGRITY_PACKAGE_NAME: Env.schema.string(),

  // AppsFlyer Configs
  APPS_FLYER_S2S_TOKEN: Env.schema.string(),
  APPS_FLYER_ANDROID_APP_ID: Env.schema.string(),
  APPS_FLYER_IOS_APP_ID: Env.schema.string(),

  NOVIO_X_API_KEY: Env.schema.string(),
  BUREAU_SERVICE_API_KEY: Env.schema.string(),
  BUREAU_SERVICE_BASE_URL: Env.schema.string(),
  NOVIO_SCORE_API_BASE_URL: Env.schema.string(),
  NOVIO_SCORE_API_KEY: Env.schema.string(),

  SECURED_CARD_VARIATION_A_REDIRECTION_PERCENT: Env.schema.enum(Object.values(SecuredCardRolloutRatioEnum)),
  SECURED_CARD_REDIRECTION_PERCENT: Env.schema.number(),

  MONEY_CONTROL_REDIRECT_URL: Env.schema.string({ format: 'url' }),

  CUSTOMER_PERSONAL_INFO_CAPTURE_PERCENT: Env.schema.number(),

  SBM_CARD_REDIRECTION_PERCENT: Env.schema.number(),
  DCB_CARD_REDIRECTION_PERCENT: Env.schema.number(),
  IOB_CARD_REDIRECTION_PERCENT: Env.schema.number(),
  SBM_HEADLESS_REDIRECTION_PERCENT: Env.schema.number(),

  DISCOVERY_JOURNEY_REDIRECTION_PERCENT: Env.schema.number(),
  NOVIO_CARDS_SECTION_DISPLAY_PERCENT: Env.schema.number(),
  ENABLE_UPI_SHORTCUT: Env.schema.boolean.optional(),

  DCB_SFTP_HOST: Env.schema.string(),
  DCB_SFTP_PORT: Env.schema.number(),
  DCB_SFTP_USERNAME: Env.schema.string(),
  DCB_SFTP_PASSWORD: Env.schema.string(),
  DCB_SFTP_REMOTE_DIRECTORY: Env.schema.string(),

  SBM_SFTP_HOST: Env.schema.string(),
  SBM_SFTP_PORT: Env.schema.number(),
  SBM_SFTP_USERNAME: Env.schema.string(),
  SBM_SFTP_PASSWORD: Env.schema.string(),
  SBM_SFTP_REMOTE_DIRECTORY: Env.schema.string(),

  CRIF_API_VERSION_V2_PERCENT: Env.schema.number(),
  // OnArrival Integration
  ON_ARRIVAL_ORGANIZATION_ID: Env.schema.string(),
  ON_ARRIVAL_ORGANIZATION_CODE: Env.schema.string(),
  ON_ARRIVAL_JWT_ISSUER: Env.schema.string(),
  ON_ARRIVAL_API_BASE_URL: Env.schema.string({ format: 'url' }),
  ON_ARRIVAL_WEBHOOK_SECRET: Env.schema.string(),
  ON_ARRIVAL_API_KEY: Env.schema.string(),

  FIREBASE_ANALYTICS_ANDROID_APP_ID: Env.schema.string(),
  FIREBASE_ANALYTICS_IOS_APP_ID: Env.schema.string(),
  FIREBASE_ANALYTICS_ANDROID_API_SECRET: Env.schema.string(),
  FIREBASE_ANALYTICS_IOS_API_SECRET: Env.schema.string(),

  IOB_CLIENT_ID: Env.schema.string(),
  IOB_CLIENT_SECRET: Env.schema.string(),
  IOB_API_KEY: Env.schema.string(),

  IOB_VCIP_CLIENT_ID: Env.schema.string(),
  IOB_VCIP_CLIENT_SECRET: Env.schema.string(),

  IOB_NTT_MERCH_ID: Env.schema.number(),
  IOB_NTT_MCC_CODE: Env.schema.number(),
  IOB_NTT_PASSWORD: Env.schema.string(),
  IOB_NTT_HASH_KEY: Env.schema.string(),

  ISG_CALLBACK_AUTH_TOKEN: Env.schema.string(),
  IOB_ISG_USER_ID: Env.schema.string(),
  IOB_ISG_PASSWORD: Env.schema.string(),
  IOB_ISG_ENCRYPTION_KEY: Env.schema.string(),

  IOB_RAZORPAY_KEY_ID: Env.schema.string(),
  IOB_RAZORPAY_KEY_SECRET: Env.schema.string(),
  IOB_RAZORPAY_WEBHOOK_SECRET: Env.schema.string(),

  IOB_RAZORPAY_UPI_INTENT_KEY_ID: Env.schema.string(),
  IOB_RAZORPAY_UPI_INTENT_KEY_SECRET: Env.schema.string(),
  IOB_RAZORPAY_UPI_INTENT_WEBHOOK_SECRET: Env.schema.string(),

  IOB_VKYC_WEBHOOK_PASSPHRASE: Env.schema.string(),
  IOB_VKYC_WEBHOOK_CLIENT_ID: Env.schema.string(),
  IOB_VKYC_WEBHOOK_CLIENT_SECRET: Env.schema.string(),

  IOB_DB_HOST: Env.schema.string(),
  IOB_DB_PORT: Env.schema.number(),
  IOB_DB_USER: Env.schema.string(),
  IOB_DB_PASSWORD: Env.schema.string(),
  IOB_DB_NAME: Env.schema.string(),

  IOB_DEPOSIT_DEBIT_ACCOUNT_NUMBER: Env.schema.string(),

  PAYU_NOVIO_SCORE_REDIRECTION_PERCENT: Env.schema.number(),
  PAYU_REWARDS_REDIRECTION_PERCENT: Env.schema.number(),
  PAYU_FLIGHT_BOOKING_REDIRECTION_PERCENT: Env.schema.number(),

  PAYU_KEY: Env.schema.string(),
  PAYU_SALT: Env.schema.string(),

  YES_BANK_PRODUCT_CODE: Env.schema.string(),
  YES_BANK_RUPAY_CARD_PRODUCT_CODE: Env.schema.string(),
  YES_BANK_MASTERCARD_PRODUCT_CODE: Env.schema.string(),

  NOVIO_UPI_SERVICE_BASE_URL: Env.schema.string(),
  CLICKHOUSE_HOST: Env.schema.string(),
  CLICKHOUSE_USER: Env.schema.string(),
  CLICKHOUSE_PASSWORD: Env.schema.string(),
  CLICKHOUSE_DATABASE: Env.schema.string(),
});
