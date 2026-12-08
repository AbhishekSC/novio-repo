import env from '#start/env';

export enum SmsProviderEnum {
  KALEYRA = 'KALEYRA',
  MSG91 = 'MSG91',
}

export type SmsConfig = {
  provider: SmsProviderEnum;
  httpTimeoutMs: number;
  kaleyra: {
    baseUrl: string;
    senderId: string;
    securityIdentifier: string;
    key: string;
  };
  msg91: {
    baseUrl: string;
    senderId: string;
    key: string;
  };
};

const smsConfig: SmsConfig = {
  provider: (env.get('SMS_PROVIDER') as SmsProviderEnum) ?? SmsProviderEnum.KALEYRA,
  httpTimeoutMs: env.get('SMS_HTTP_TIMEOUT_MS', 10_000),
  kaleyra: {
    baseUrl: env.get('KALEYRA_BASE_URL', 'https://api.kaleyra.io'),
    senderId: env.get('KALEYRA_SMS_SENDER_ID', ''),
    securityIdentifier: env.get('KALEYRA_SECURITY_IDENTIFIER', ''),
    key: env.get('KALEYRA_SMS_KEY', ''),
  },
  msg91: {
    baseUrl: env.get('MSG91_BASE_URL', 'https://api.msg91.com'),
    senderId: env.get('MSG91_SMS_SENDER_ID', ''),
    key: env.get('MSG91_SMS_KEY', ''),
  },
};

export default smsConfig;
