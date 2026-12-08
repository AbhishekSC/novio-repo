import env from '#start/env';

export type WhatsappConfig = {
  baseUrl: string;
  optinBaseUrl: string;
  accessKey: string;
  sourceNumber: string;
  channel: string;
  version: string;
  httpTimeoutMs: number;
};

const whatsappConfig: WhatsappConfig = {
  baseUrl: env.get('WHATSAPP_BASE_URL', 'https://rcmapi.instaalerts.zone'),
  optinBaseUrl: env.get('WHATSAPP_OPTIN_BASE_URL', 'https://vapi.instaalerts.zone'),
  accessKey: env.get('WHATSAPP_ACCESS_KEY', ''),
  sourceNumber: env.get('WHATSAPP_SOURCE_NUMBER', ''),
  channel: env.get('WHATSAPP_CHANNEL', 'WABA'),
  version: env.get('WHATSAPP_VERSION', 'v1.0.9'),
  httpTimeoutMs: env.get('WHATSAPP_HTTP_TIMEOUT_MS', 10_000),
};

export default whatsappConfig;
