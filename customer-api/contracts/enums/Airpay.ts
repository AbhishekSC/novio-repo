export enum AirpayTransactionStatusEnum {
  'Success' = '200',
  'Transaction in Process' = '211',
  'Failed' = '400',
  'Dropped' = '401',
  'Cancel' = '402',
  'Cancel2' = '502',
  'Incomplete' = '403',
  'Bounced' = '405',
  'No Records' = '503',
}

export enum AirpayCurrencyEnum {
  INR = '356',
}

export enum AirpayIsoCurrencyEnum {
  INR = 'INR',
}

export enum AirpayTransactionPaymentStatusEnum {
  'SUCCESS' = 'SUCCESS',
  'INCOMPLETE' = 'INCOMPLETE',
  'FAIL' = 'FAIL',
  'INPROCESS' = 'INPROCESS',
  'Mandate Approved' = 'Mandate Approved',
  'AUTHORIZE' = 'AUTHORIZE',
  'AUTHORIZATION' = 'AUTHORIZATION',
  'CAPTURE' = 'CAPTURE',
  'VOIDED' = 'VOIDED',
  'RISK' = 'RISK',
  'REFUND' = 'REFUND',
  'CHARGEBACK' = 'CHARGEBACK',
  'OTHER' = 'OTHER',
  'FAILED' = 'FAILED',
  'REFUNDED' = 'REFUNDED',
}

export enum AirpayTransactionProductTypeEnum {
  VALUE_PACK = 'VALUE_PACK',
  REWARD = 'REWARD',
  NOVIO_SCORE = 'NOVIO_SCORE',
  FLIGHT_BOOKING = 'FLIGHT_BOOKING',
}

export enum AirpayScreenEnum {
  PAYMENT_GATEWAY_SCREEN = 'PAYMENT_GATEWAY_SCREEN',
}

export enum AirpayTransactionTypeEnum {
  SALE = '320',
  REFUND = '340',
}

export enum AirpayChmodEnum {
  UPI = 'upi',
  CREDIT_CARD = 'pgcc',
  UPI_AND_CREDIT_CARD = 'upi_pgcc',
}
