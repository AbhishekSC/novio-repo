import { BookingTimelineEventSourceEnum, RefundTypeEnum } from '#contracts/enums/on_arrival';
import { CoinsEarnedStatusEnum } from '#contracts/enums/on_arrival';
import { RewardsTransactionStatusEnum } from '#contracts/enums/rewards';

// Faithful port of customer-api's contracts/types/BookingTransactionTimeline.ts
export type BookingTransactionTimelineMeta = {
  eventSource: BookingTimelineEventSourceEnum;

  coinsEarnedStatus?: CoinsEarnedStatusEnum;
  rewardsTransactionStatus?: RewardsTransactionStatusEnum;
  previousStatus?: string;
  previousBookingStatus?: string;
  previousCoinsEarnedStatus?: CoinsEarnedStatusEnum;

  eventData?: {
    orderId?: string;
    totalAmount?: number;
    amountInCash?: number;
    amountInCoins?: number;
    coinsRedeemed?: number;

    transactionId?: string;
    failureReason?: string;

    bookingReference?: string;
    cancellationReason?: string;
    oldFulfillmentDate?: string;
    newFulfillmentDate?: string;

    refund?: {
      refundReference?: string;
      refundType?: RefundTypeEnum;
      totalRefundAmount?: number;
      cashRefund?: number;
      coinsRefund?: number;
      coinsRefundValue?: number;
      refundReason?: string;
      completedAt?: string;
    };
    coins?: {
      earnedCoins?: number;
      rewardsTransactionId?: number;
      percentagePerBooking?: number;
      creditedAt?: string | null;
      ineligibilityReason?: string;
    };
    booking?: {
      bookingReference?: string;
      cancellationReason?: string;
    };
  };

  webhookLogId?: number;
  transactionId?: number | null;
  rewardsTransactionId?: number | null;

  remarks?: string;
  processedBy?: string;
};
