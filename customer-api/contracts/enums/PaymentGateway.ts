import { AirpayChmodEnum, AirpayTransactionProductTypeEnum } from './Airpay';
import { EnforcePaymentListItemType } from '../types/PayU';
import { PayUPaymentModeEnum } from './PayU';

export const PRODUCT_AIRPAY_CHMOD_MAP: Record<AirpayTransactionProductTypeEnum, AirpayChmodEnum> = {
  [AirpayTransactionProductTypeEnum.NOVIO_SCORE]: AirpayChmodEnum.UPI,
  [AirpayTransactionProductTypeEnum.REWARD]: AirpayChmodEnum.UPI,
  [AirpayTransactionProductTypeEnum.VALUE_PACK]: AirpayChmodEnum.UPI,
  [AirpayTransactionProductTypeEnum.FLIGHT_BOOKING]: AirpayChmodEnum.UPI_AND_CREDIT_CARD,
};

export const PRODUCT_PAYU_ENFORCE_PAYMENT_LIST_MAP: Record<
  AirpayTransactionProductTypeEnum,
  EnforcePaymentListItemType[]
> = {
  [AirpayTransactionProductTypeEnum.NOVIO_SCORE]: [{ payment_type: PayUPaymentModeEnum.UPI }],
  [AirpayTransactionProductTypeEnum.REWARD]: [{ payment_type: PayUPaymentModeEnum.UPI }],
  [AirpayTransactionProductTypeEnum.VALUE_PACK]: [{ payment_type: PayUPaymentModeEnum.UPI }],
  [AirpayTransactionProductTypeEnum.FLIGHT_BOOKING]: [
    { payment_type: PayUPaymentModeEnum.UPI },
    { payment_type: PayUPaymentModeEnum.CARD },
  ],
};
