export type AirpayApiConfig = {
  merchantId: string;
  username: string;
  password: string;
  secret: string;
};

export enum AirpayStepEnum {
  INITIATE_REFUND = 'INITIATE_REFUND',
  ORDER_CONFIRMATION = 'ORDER_CONFIRMATION',
}
