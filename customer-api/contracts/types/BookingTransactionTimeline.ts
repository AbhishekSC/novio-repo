import { BookingTimelineEventSourceEnum, RefundTypeEnum } from 'Contracts/enums/OnArrival';
import { CoinsEarnedStatusEnum } from 'App/Models/BookingTransaction';
import { RewardsTransactionStatusEnum } from 'Contracts/enums/Rewards';

export type BookingTransactionTimelineMeta = {
  // Event context
  eventSource: BookingTimelineEventSourceEnum;

  // Status tracking
  coinsEarnedStatus?: CoinsEarnedStatusEnum;
  rewardsTransactionStatus?: RewardsTransactionStatusEnum;
  previousStatus?: string;
  previousBookingStatus?: string;
  previousCoinsEarnedStatus?: CoinsEarnedStatusEnum;

  // Event data (event-specific details)
  eventData?: {
    // For TRANSACTION_INITIATED
    orderId?: string;
    totalAmount?: number;
    amountInCash?: number;
    amountInCoins?: number;
    coinsRedeemed?: number;

    // For PAYMENT events
    transactionId?: string;
    failureReason?: string;

    // For BOOKING events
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

  // Links to related entities
  webhookLogId?: number;
  transactionId?: number;
  rewardsTransactionId?: number;

  // Additional notes
  remarks?: string;
  processedBy?: string;
};
