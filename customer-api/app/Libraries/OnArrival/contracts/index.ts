import Env from '@ioc:Adonis/Core/Env';

export enum OnArrivalWebhookTypeEnum {
  PAYMENT = 'PAYMENT',
  REFUND = 'REFUND',
}

export interface OnArrivalApiConfig {
  apiBaseUrl: string;
  apiKey: string;
  apiTimeout: number;
  gateway: string;
}

export const getOnArrivalConfig = (): OnArrivalApiConfig => ({
  apiBaseUrl: Env.get('ON_ARRIVAL_API_BASE_URL'),
  apiKey: Env.get('ON_ARRIVAL_API_KEY'),
  apiTimeout: 30000, // 30 seconds
  gateway: 'NOVIO_GATEWAY',
});
