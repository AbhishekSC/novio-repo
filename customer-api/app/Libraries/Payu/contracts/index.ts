export type PayuApiConfig = {
  key: string;
  salt: string;
};

export enum PayuStepEnum {
  INITIATE_REFUND = 'INITIATE_REFUND',
  VERIFY_PAYMENT = 'VERIFY_PAYMENT',
  CHECK_REFUND_STATUS = 'CHECK_REFUND_STATUS',
  PAYU_CALLBACK_RESPONSE = 'PAYU_CALLBACK_RESPONSE',
}

export enum PayuApiCommandEnum {
  VERIFY_PAYMENT = 'verify_payment',
  CANCEL_REFUND_TRANSACTION = 'cancel_refund_transaction',
  CHECK_ACTION_STATUS = 'check_action_status',
}
