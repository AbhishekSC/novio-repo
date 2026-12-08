import { PaymentChannel } from './Customer';

export enum PayUTransactionStatusEnum {
  SUCCESS = 'success',
  FAILURE = 'failure',
  PENDING = 'pending',
}

export enum PayUUnmappedStatusEnum {
  AUTH = 'auth',
  CAPTURED = 'captured',
  USER_CANCELLED = 'userCancelled',
  BOUNCED = 'bounced',
  DROPPED = 'dropped',
  FAILED = 'failed',
  AUTO_REFUND = 'autoRefund',
  INITIATED = 'initiated',
  IN_PROGRESS = 'in progress',
  PENDING = 'pending',
}

export enum PayUPaymentModeEnum {
  NB = 'NB',
  CC = 'CC',
  DC = 'DC',
  CASH = 'CASH',
  UPI = 'UPI',
  EMI = 'EMI',
  NEFTRTGS = 'NEFTRTGS',
  BNPL = 'BNPL',
  QR = 'QR',
  LR = 'LR',
  WALLET = 'WALLET',
  CARD = 'CARD',
}

export const PayUPaymentModeToChannelMapping: Partial<Record<PayUPaymentModeEnum, PaymentChannel>> = {
  [PayUPaymentModeEnum.NB]: PaymentChannel.nb,
  [PayUPaymentModeEnum.CC]: PaymentChannel.pgcc,
  [PayUPaymentModeEnum.DC]: PaymentChannel.pgdc,
  [PayUPaymentModeEnum.CASH]: PaymentChannel.wallet,
  [PayUPaymentModeEnum.UPI]: PaymentChannel.upi,
  [PayUPaymentModeEnum.EMI]: PaymentChannel.emi,
  [PayUPaymentModeEnum.NEFTRTGS]: PaymentChannel.rtgs,
  [PayUPaymentModeEnum.BNPL]: PaymentChannel.payltr,
  [PayUPaymentModeEnum.QR]: PaymentChannel.btqr,
};

export const PayUPaymentModeDisplayMapping: Record<PayUPaymentModeEnum, string> = {
  [PayUPaymentModeEnum.NB]: 'Net Banking',
  [PayUPaymentModeEnum.CC]: 'Credit Card',
  [PayUPaymentModeEnum.DC]: 'Debit Card',
  [PayUPaymentModeEnum.CASH]: 'Wallet',
  [PayUPaymentModeEnum.UPI]: 'UPI',
  [PayUPaymentModeEnum.EMI]: 'EMI',
  [PayUPaymentModeEnum.NEFTRTGS]: 'NEFT/RTGS',
  [PayUPaymentModeEnum.BNPL]: 'Buy Now Pay Later',
  [PayUPaymentModeEnum.QR]: 'QR',
  [PayUPaymentModeEnum.LR]: 'Pay with Rewards',
  [PayUPaymentModeEnum.WALLET]: 'Wallet',
  [PayUPaymentModeEnum.CARD]: 'Card',
};
