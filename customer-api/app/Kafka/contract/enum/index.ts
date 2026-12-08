export enum KafkaGroupId {
  NOVIO_NOTIFICATION_GROUP = 'novio-notification-group',
  NOVIO_UPI_GROUP = 'novio-upi-group',
  NOVIO_UPI_VPA_GROUP = 'novio-upi-vpa-group',
  NOVIO_CORE_GROUP = 'novio-core-group',
}

export const KafkaTopic = {
  UPI: {
    NOVIO_UPI_REWARDS: 'novio-upi-rewards-topic',
    NOVIO_UPI_VPA_OR_STATUS: 'novio-upi-vpa-or-status-topic',
  },
  NOTIFICATION: {
    NOVIO_ALL_NOTIFICATION_TOPIC: 'novio-all-notification-topic',
  },
  NOVIO_LOGGING_TOPIC: 'novio-logging-topic',
  NOVIO_CUSTOMER_DETAILS: 'novio-customer-details-topic',
  REWARDS: {
    // Forwards to novio-reward-service, which now owns the Coin Ledger.
    // Payload matches RewardsTransactionService.creditNovioCoinsForOliveUpiTransaction's
    // real params — that method's body has been migrated there, not reimplemented.
    UPI_EARN_FORWARD: 'reward-upi-earn-forward-topic',
    // Generic bank-earn forward (SBM/DCB/IOB): same payload shape
    // EarnedRewardsService.updateRewardCoins()/revertRewardsEarnedTransactions()
    // used to take locally, now consumed by reward-service's EarnedRewardsHandler.
    EARN_TRIGGER: 'reward-earn-trigger-topic',
    // Per-row DCB earn forward: coins arrive pre-computed (unlike EARN_TRIGGER's
    // points_type array), and revert is scoped to one transactionId+entityId.
    DCB_EARN_TRIGGER: 'reward-dcb-earn-trigger-topic',
    // Plain credit forward, no revert/summing/cap logic — matches IOB's real
    // webhook handler, which calls creditRewardsTransaction directly today.
    EARN_CREDIT: 'reward-earn-credit-topic',
    // Promo bucket credit forward: referral earn, admin promo-coin uploads, and
    // milestone bonus all funnel through this same real branch (a fresh
    // time-bound RewardsSummary per grant, not a resummed per-source bucket).
    PROMO_EARN_CREDIT: 'reward-promo-earn-credit-topic',
    // reward-service -> customer-api: "coins were spent, sync the bank
    // ledger." Consumed here to fire the real SBM live burn call / DCB burn
    // file-row creation, same as completeRewardPurchaseTransaction used to
    // trigger inline before BURN migrated.
    USAGE_SYNC_BACK: 'reward-usage-sync-back-topic',
    // customer-api's payment webhook forwards the successful voucher-purchase
    // payment result here instead of writing RewardsAssignmentQueueLog
    // locally — reward-service now owns the whole assignment worker
    // (Edenred/QwikCilver/Hubble calls included), not just the coin ledger.
    VOUCHER_ASSIGNMENT_TRIGGER: 'reward-voucher-assignment-trigger-topic',
    // customer-api payment failure/cancel webhook forwards here to release
    // coins from HOLD back to customer balance asynchronously.
    BURN_CANCEL: 'reward-burn-cancel-topic',
    // customer-api's OnArrival payment-success webhook forwards here instead
    // of calling RewardServiceBurnClient.convertHoldToSpent() directly and
    // synchronously — same dual-write-risk class as VOUCHER_ASSIGNMENT_TRIGGER
    // had before its outbox fix, just not yet urgent since
    // onarrival:reconcile-coin-transitions already provides eventual
    // correctness. Published via the same transactional-outbox pattern
    // (KafkaOutboxService), written in the same DB transaction as the
    // booking status commit.
    BURN_COMPLETION_TRIGGER: 'reward-burn-completion-trigger-topic',
    // reward-service -> customer-api: per-row ack (success/failure) after it
    // actually attempts the DCB earn credit — DcbEarnedRewardsQueue no longer
    // marks a row PROCESSED just because the forward topic publish succeeded;
    // it waits for this real outcome before finalizing the file and emailing
    // the report.
    DCB_EARN_ACK: 'reward-dcb-earn-ack-topic',
    // reward-service -> customer-api: per-batch ack (success/failure) after
    // it actually attempts the SBM earn credit — same reasoning as
    // DCB_EARN_ACK. Also lets the existing rewards:earned-rewards-retry
    // command (which only retries error=true rows) actually see a failure
    // that happened on reward-service's side.
    EARN_ACK: 'reward-earn-ack-topic',
    // reward-service -> customer-api: per-grant ack (success/failure) after it
    // actually attempts the PROMO_EARN_CREDIT credit — same reasoning as
    // DCB_EARN_ACK/EARN_ACK. Shared by all three PROMO_EARN_CREDIT callers
    // (referral, admin promo upload, milestone bonus); routed by the
    // sourceReference prefix each of them already sends for idempotency.
    PROMO_EARN_ACK: 'reward-promo-earn-ack-topic',
    // customer-api -> reward-service: Airpay confirmed a refund for a
    // voucher purchase. customer-api only reports the fact (Payment
    // domain); reward-service decides internally whether that means
    // REFUND_INITIATED or a cancel, since that decision depends entirely
    // on reward-service's own CustomerReward state.
    PAYMENT_REFUND_CONFIRMED: 'reward-payment-refund-confirmed-topic',
    PAYMENT_TRANSACTION_SYNC: 'novio-payment-transaction-events',
    REWARD_BLOCK_LIST_SYNC: 'reward-block-list-sync',
    // novio-api -> reward-service: fire-and-forget cache update after an
    // invoice PDF is generated and uploaded to S3 — pure bookkeeping, no
    // state decision; the customer already has their PDF by this point.
    INVOICE_DOCUMENT_SYNC: 'reward-invoice-document-sync-topic',
    BOOKING_PAYMENT_CALLBACK: 'reward-booking-payment-callback-topic',
  },
};

export enum NotificationChannelEnum {
  CLEVER_TAP = 'CLEVER_TAP',
  MIX_PANEL = 'MIX_PANEL',
  FIREBASE = 'FIREBASE',
  APPS_FLYER = 'APPS_FLYER',
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  WHATSAPP = 'WHATSAPP',
}

export enum NotificationTypeEnum {
  EVENT = 'event',
  PROFILE = 'profile',
}

export enum LoggingLogTypeEnum {
  API_REQUEST = 'api_request',
  API_SDK_REQUEST = 'api_sdk_request',
  REQUEST_RESPONSE = 'request_response',
  DEBUGGING = 'debugging',
}

export enum LoggingIdentifierEnum {
  GENERATE_TOKEN = 'generate_token',
  API_SDK_REQUEST = 'api_sdk_request',
  UPI_QUEUE_PROCESSING = 'upi_queue_processing',
}
