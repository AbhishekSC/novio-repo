import { PaymentGatewayMetaInfoType } from 'App/Services/OnArrival/BookingsPaymentService';
import { PaymentStatusEnum, PaymentGatewayEnum, RefundResultStatusEnum } from 'Contracts/enums/OnArrival';
import { AirpayChmodEnum } from '../enums/Airpay';
import { EnforcePaymentListItemType } from './PayU';

export type RewardsEarnedItemType = {
  type: string; // 'COINS'
  id: string; // construct name
  status: string; // 'PENDING' | 'PROCESSED' | 'INELIGIBLE'
  quantity: number; // number of coins
  valueInInr: number; // monetary value
  programId?: string; // e.g., 'CASHBACK', 'REFERRAL'
  expiryDate?: string; // ISO date string
  displayMessage?: string;
  reason?: string;
};

export type RewardsEarnedResponseType = {
  items: RewardsEarnedItemType[];
  status: string; // 'PENDING' | 'PROCESSED' | 'INELIGIBLE'
  amount: number; // total value in INR
  displayMessage: string[];
  processedAt?: string;
};

export type RewardsResponseType = {
  earned?: RewardsEarnedResponseType;
};

export type OnArrivalTokenResponseType = {
  token: string;
  userId: string;
  organizationId: string;
  organizationCode: string;
};

export type OnArrivalFlightDataType = {
  id?: string;
  flightSearchId?: string;
  bookingId?: string;
  bookingStatus?: string;
  bookingDate?: string;
  tripType?: string;
  tripStartDate?: string;
  tripEndDate?: string;
  international?: boolean;
  supplierCode?: string;
  userOrgCode?: string;
  flightSearchInfo?: Record<string, unknown>;
  flights?: Array<{
    id?: string;
    departure?: string;
    arrival?: string;
    pnrNumber?: string;
    segments?: Array<Record<string, unknown>>;
    [key: string]: unknown;
  }>;
  contactDetails?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phoneNumber?: string;
    [key: string]: unknown;
  };
  travellers?: Array<{
    firstName?: string;
    lastName?: string;
    type?: string;
    gender?: string;
    [key: string]: unknown;
  }>;
  travellerCount?: {
    adult?: number;
    child?: number;
    infant?: number;
    [key: string]: unknown;
  };
  orderAmount?: {
    currency?: string;
    totalAmount?: number;
    taxAmount?: number;
    baseAmount?: number;
    convenienceFee?: number;
    paymentSummary?: {
      method?: string;
      status?: string;
      payedAt?: string;
      paymentId?: string;
      paymentMode?: string;
      totalAmount?: number;
      amountInCash?: number;
      amountInCoins?: number;
      transactionId?: string;
      amountRefunded?: number;
      paymentGateway?: string;
    };
    [key: string]: unknown;
  };
  logs?: Array<{
    status?: string;
    message?: string | null;
    createdAt?: string;
  }>;
  downloadAttachment?: {
    eticket?: {
      url?: string;
      type?: string;
    };
    invoice?: unknown;
  };
  orderCurrentStatus?: string;
  selectedFareOption?: unknown;
  [key: string]: unknown;
};

// Keep old FlightDetailsType for legacy compatibility
export type FlightDetailsType = OnArrivalFlightDataType;

export type EarnCampaignType = {
  type: string;
  offerType: string;
  campaignName: string;
  displayMessage: string;
  percentagePerBooking: number;
  isVisible: boolean;
  order: number;
};

export type EarnedCampaignType = {
  type: string;
  offerType: string;
  campaignName: string;
  displayMessage: string;
  percentagePerBooking?: number;
  strikeOffPercentagePerBooking?: number;
  amountPerBooking?: number;
  strikeOffAmountPerBooking?: number;
  isVisible: boolean;
  order: number;
};

export type DiscountCampaignType = {
  type: string;
  offerType: string;
  percentagePerBooking: number;
  maxAmountPerBooking?: number;
  displayMessage: string;
  subDisplayMessage: string;
  order: number;
  applicableEntity: string[];
};

export type BurnConfigType = {
  type?: string;
  offerType?: string;
  displayMessage?: string;
  subDisplayMessage?: string;
  coinsBalance: number;
  convertionPerInrValue: number;
  maxBurnPercentagePerBooking?: number;
};

export type SelectedBurnCampaignType = {
  type: string;
  offerType: string;
  coinsValue: number;
  coinsRedeemed: number;
};

export type SelectedEarnCampaignType = {
  type: string;
  offerType: string;
  earnedCoins?: number;
  percentagePerBooking: number;
};

export type SelectedDiscountCampaignType = {
  type: string;
  offerType: string;
  discountedAmount?: number;
  percentagePerBooking?: number;
};

export type SelectedCampaignsType = {
  burnCampaign?: SelectedBurnCampaignType;
  earnCampaign?: SelectedEarnCampaignType;
  discountCampaign?: SelectedDiscountCampaignType;
};

export type OrderAmountType = {
  id?: string;
  baseAmount?: number;
  totalAmount?: number;
  convenienceFee?: number;
  strikeOfConvenienceFee?: number;
  totalTaxAndFee?: number;
  mealCharges?: number;
  seatCharges?: number;
  baggageCharges?: number;
  ancillaryCharges?: number;
  discountAmount?: number;
  currency?: string;
  currencyCountry?: string;
  entityName?: string;
  source?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};

export type PaymentInitMetaInfoType = {
  orderAmount?: OrderAmountType;
  selectedCampaigns?: SelectedCampaignsType;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};

export type CampaignType = {
  earn: EarnCampaignType[];
  discounts: DiscountCampaignType[];
  burn?: BurnConfigType;
};

export type OnArrivalProfileResponseType = {
  user: {
    id: string;
    username: string;
    email: string;
    mobile: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    gender: string;
    tags: string[];
  };
  campaigns: CampaignType[];
};

export type OnArrivalInitiatePaymentResponseType = {
  paymentId: number;
  orderId: string;
  transactionId: string;
  paymentGatewayMetaInfo: PaymentGatewayMetaInfoType;
  amountInCash: number;
  amountInCoins: number;
  coinsRedeemed: number;
  totalAmount: number;
  createdAt: string;
};

export type OnArrivalPaymentStatusResponseType = {
  paymentId: string;
  amountInCash: number;
  amountInCoins: number;
  totalAmount: number;
  coinRedeemed: number;
  status: PaymentStatusEnum;
  paymentGateway: PaymentGatewayEnum;
  paymentMode?: string;
  userId: string;
  currency: string;
  payedAt?: string;
  createdAt: string;
  gatewayResponseCode?: string;
  utr: string;
  rrn?: string;
  earnedCampaigns?: EarnedCampaignType[];
  rewards?: RewardsResponseType;
  metadata?: {
    deviceId?: string;
    ipAddress?: string;
    userAgent?: string;
    bookingTransactionId?: number;
    transactionStatus?: string;
    bookingStatus?: string;
    //eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
  };
};

export type OnArrivalInitiateRefundResponseType = {
  refundId: string;
  paymentId: number;
  refundAmount: number;
  cashRefunded: number;
  coinsRefunded: number;
  status: RefundResultStatusEnum; // refund status
  refundGateway: PaymentGatewayEnum;
  rrn: string;
  utr: string;
  initiatedAt: string;
  processedAt: string;
  completedAt: string;
  metadata?: Record<string, any>; //eslint-disable-line @typescript-eslint/no-explicit-any
};

export type OnArrivalGetAirpayDetailsResponseType = {
  airpayTransactionId: number;
  transactionId: number;
  orderId: string;
  transactionStatus: string;
  amount: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  paymentData: any;
  onArrivalOrderId: string | null;
  chmod?: AirpayChmodEnum;
  paymentGateway: PaymentGatewayEnum;
  enforcePaymentList?: EnforcePaymentListItemType[];
};

export type OnArrivalTransactionStatusResponseType = {
  bookingTransactionId: number;
  bookingReference: string | null;
  transactionStatus: string;
  bookingStatus: string;
  onArrivalOrderId: string;
  utr: string | null;
  rrn: string | null;
  refundDetails: Array<{
    refundAmount: number;
    refundPercentage: number;
    refundDate: string;
    coinsReleased: number;
    coinsBurned: number;
    cashRefund?: number;
    refundReference?: string;
  }>;
};

export type OnArrivalRefundListResponseType = {
  refundId: string;
  paymentId: string;
  status: string;
  refundAmount: number;
  cashRefunded: number;
  coinsRefunded: number;
  coinsRefundedValue: number;
  refundGateway: PaymentGatewayEnum;
  isPartialRefund: boolean;
  createdAt: string;
  refundedAt?: string;
  completedAt?: string;
};
export type OnArrivalWebhookResponseType = {
  success: boolean;
  message: string;
  webhookLogId: number;
};

export type OnArrivalNotificationResponseType = {
  success: boolean;
  message: string;
  notificationLogId: number;
};
