import { InitiateAirpayTransactionResponseType } from 'Contracts/types/Airpay';
import { PaymentTransactionStatusEnum } from './Customer';
import { DateTime } from 'luxon';
import { BookingStatusEnum, BookingTransactionStatusEnum } from 'App/Models/BookingTransaction';
import { BookingTransactionStatusScreenType } from './ScreenView';
import { EnforcePaymentListItemType, InitiatePayUTransactionResponseType } from '../types/PayU';
import { AirpayChmodEnum } from './Airpay';
import { PaymentGatewayEnum } from './OnArrival';

export enum VoucherPartnerEnum {
  EDENRED = 'EDENRED',
  QWIKCILVER = 'QWIKCILVER',
  HUBBLE = 'HUBBLE',
}

export enum VoucherCategoryEnum {
  SHOPPING = 'SHOPPING',
  ENTERTAINMENT = 'ENTERTAINMENT',
  GROCERY = 'GROCERY',
  FOOD = 'FOOD',
  TRAVEL = 'TRAVEL',
  MOVIE = 'MOVIE',
  ONLINE_FOOD_BEVERAGE = 'Online F&B',
  GROCERY_DEPT_STORES = 'Grocery Dept. Stores',
}

export enum RewardsAssignmentStatusEnum {
  IN_PROGRESS = 'IN_PROGRESS',
  FAILED = 'FAILED',
  VOUCHER_ASSIGNED = 'VOUCHER_ASSIGNED',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUND_SUCCESS = 'REFUND_SUCCESS',
}

export enum RewardsStatusEnum {
  ASSIGNMENT_IN_PROGRESS = 'ASSIGNMENT_IN_PROGRESS',
  FAILED = 'FAILED',
  ASSIGNED = 'ASSIGNED',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUND_SUCCESS = 'REFUND_SUCCESS',
}

export const RewardStatusDisplayMapping = {
  [RewardsStatusEnum.ASSIGNMENT_IN_PROGRESS]: 'Assignment in Progress',
  [RewardsStatusEnum.FAILED]: 'Failed',
  [RewardsStatusEnum.ASSIGNED]: 'Assigned',
  [RewardsStatusEnum.REFUND_INITIATED]: 'Refund Initiated',
  [RewardsStatusEnum.REFUND_SUCCESS]: 'Refund Successful',
};

export enum EdenRedStepEnum {
  AUTHENTICATION = 'AUTHENTICATION',
  MULTI_VOUCHER = 'MULTI_VOUCHER',
}

export enum QwikCilverStepEnum {
  GENERATE_AUTH_CODE = 'GENERATE_AUTH_CODE',
  GENERATE_BEARER_TOKEN = 'GENERATE_BEARER_TOKEN',
  CREATE_ORDER = 'CREATE_ORDER',
  ORDER_STATUS = 'ORDER_STATUS',
  ACTIVATED_CARDS = 'ACTIVATED_CARDS',
}

export enum HubbleStepEnum {
  LOGIN = 'HUBBLE_LOGIN',
  CREATE_ORDER = 'HUBBLE_CREATE_ORDER',
  ORDER_STATUS = 'HUBBLE_ORDER_STATUS',
  GET_ORDER_BY_REFERENCE = 'HUBBLE_GET_ORDER_BY_REFERENCE',
}

export enum RewardsScreenEnum {
  REWARD_DETAILS_SCREEN = 'REWARD_DETAILS_SCREEN',
  REWARD_PAYMENT_GATEWAY_SCREEN = 'REWARD_PAYMENT_GATEWAY_SCREEN',
  REWARD_STATUS_SCREEN = 'REWARD_STATUS_SCREEN',
  REWARD_REDEMPTION_DETAILS_SCREEN = 'REWARD_REDEMPTION_DETAILS_SCREEN',
}

export enum RewardRefundStatus {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  INITIATED = 'INITIATED',
}

export type RewardsPurchaseResponseType = {
  voucherId: string;
  initiateTransaction: boolean;
  initiateTransactionData: InitiateAirpayTransactionResponseType | InitiatePayUTransactionResponseType | null;
  action: { screen: RewardsScreenEnum | null };
  paymentGateway: PaymentGatewayEnum;
  chmod?: AirpayChmodEnum;
  enforcePaymentList?: EnforcePaymentListItemType[];
};

export type RewardsTransactionStatusResponseType = {
  transactionId: number;
  voucherId?: string;
  productType: string;
  title: string;
  amount: number;
  logo: string;
  bookingTransactionId: number | undefined;
  bookingReference?: string | null;
  bookingStatus?: BookingStatusEnum | null;
  transactionStatus?: BookingTransactionStatusEnum | null;
  statusIcon?: string | null;
  statusScreen?: BookingTransactionStatusScreenType | null;
  paymentStatus: PaymentTransactionStatusEnum;
  assignmentStatus: RewardsStatusEnum | null;
  screen: RewardsScreenEnum | null;
  refundInitiationDate: DateTime | undefined;
  airpayId?: number | undefined;
  paymentGatewayTransactionId?: string | number;
};

export type RewardsRefundStatusResponseType = {
  transactionId: number;
  voucherId: string;
  title: string;
  amount: number;
  logo: string;
  refundStatus: RewardRefundStatus;
  refundInitiationDate: DateTime;
};
export enum EdenredVoucherDistributionMode {
  MANUAL = 'manual',
  AUTO = 'auto',
}

export enum QwikCilverDeliveryMode {
  API = 'API',
  ANY = 'ANY',
}

export enum QwikCilverResponseStatusEnum {
  COMPLETE = 'COMPLETE',
  PROCESSING = 'PROCESSING',
  FAILED = 'FAILED',
}

export enum EdenRedResponseStatusEnum {
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
}

export enum RewardsTransactionHistoryStatusFilterEnum {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  IN_PROGRESS = 'IN_PROGRESS',
  REFUND = 'REFUND',
  CREDIT = 'CREDIT',
  EXPIRED = 'EXPIRED',
}
