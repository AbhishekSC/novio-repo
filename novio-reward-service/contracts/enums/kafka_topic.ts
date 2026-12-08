export enum KafkaGroupId {
  NOVIO_REWARD_GROUP = 'novio-reward-group',
  PAYMENT_CACHE_GROUP = 'novio-payment-cache-group',
  REWARD_BLOCK_LIST_SYNC_GROUP = 'reward-block-list-sync-group',
  // Isolated on purpose — attemptWithRetry can block synchronously for up to
  // WEBHOOK_MAX_RETRIES x 60s (5 minutes) per message when OnArrival's
  // endpoint is unreachable. On NOVIO_REWARD_GROUP, that stalls every other
  // topic sharing the group too (partitionsConsumedConcurrently collapses to
  // 1 once any topic has only 1 partition, which is every dev topic) — a
  // stuck outbound webhook would otherwise starve earn/burn/booking-callback
  // processing for its whole retry window. Same shape as PAYMENT_CACHE_GROUP.
  ONARRIVAL_OUTBOUND_WEBHOOK_GROUP = 'reward-onarrival-outbound-webhook-group',
  // Isolated for the same reason — OnArrivalWebhookHandler/OnArrivalNotificationHandler's
  // own processWithRetry has the identical blocking shape (recursive retry
  // with WEBHOOK_RETRY_DELAY_MS=60s, up to 5 attempts = 5 minutes), confirmed
  // live: a stuck inbound webhook retry starved an unrelated UPI earn-credit
  // message on NOVIO_REWARD_GROUP during a Postman load test.
  ONARRIVAL_INBOUND_GROUP = 'reward-onarrival-inbound-group',
  VOUCHER_ASSIGNMENT_GROUP = 'reward-voucher-assignment-group',
}

export const KafkaTopic = {
  REWARDS: {
    EARN_TRIGGER: 'reward-earn-trigger-topic',
    // reward-service -> novio-api, fire-and-forget: "coins were spent, sync
    // the bank ledger." Must never block a purchase completing — novio-api
    // consumes this independently, whenever it's able to.
    USAGE_SYNC_BACK: 'reward-usage-sync-back-topic',
    // customer-api forwards its already-resolved (customerId, not novioCode)
    // UPI reward payload here, after consuming the real upstream
    // novio-upi-rewards-topic itself — same fields
    // RewardsTransactionService.creditNovioCoinsForOliveUpiTransaction takes
    // in customer-api today, just moved to a Kafka hop instead of a direct call.
    UPI_EARN_FORWARD: 'reward-upi-earn-forward-topic',
    // DCB earn, forwarded per-row from customer-api's file-parse queue after it
    // resolves entityId -> customerId. Structurally distinct from EARN_TRIGGER:
    // coins arrive pre-computed per row (DcbEarnedRewardsRow.pointsEarned), not
    // a points_type array to sum, and revert is scoped to one transaction/entity.
    DCB_EARN_TRIGGER: 'reward-dcb-earn-trigger-topic',
    // Plain credit forward, no revert/summing/cap logic — matches IOB's real
    // webhook handler today, which calls creditRewardsTransaction directly with
    // no other business rule (its revert call is commented out upstream too;
    // this migration keeps that same dormant state, not adding a rule that
    // isn't actually active in customer-api right now).
    EARN_CREDIT: 'reward-earn-credit-topic',
    // Promo bucket credit forward: referral earn, admin promo-coin uploads, and
    // milestone bonus all funnel through this same real branch (a fresh
    // time-bound RewardsSummary per grant, not a resummed per-source bucket).
    PROMO_EARN_CREDIT: 'reward-promo-earn-credit-topic',
    // novio-api -> reward-service: a voucher-purchase payment succeeded,
    // trigger the assignment worker (Edenred/QwikCilver/Hubble calls +
    // CustomerReward/RewardsAssignmentQueueLog writes), all owned here now.
    VOUCHER_ASSIGNMENT_TRIGGER: 'reward-voucher-assignment-trigger-topic',
    // novio-api -> reward-service: payment failed/cancelled, release coins from HOLD
    BURN_CANCEL: 'reward-burn-cancel-topic',
    // novio-api -> reward-service: OnArrival payment-success webhook forwards
    // here (via a transactional outbox on novio-api's side) instead of that
    // side calling convertHoldToSpent directly and synchronously — same
    // dual-write-risk class VOUCHER_ASSIGNMENT_TRIGGER had before its outbox
    // fix.
    BURN_COMPLETION_TRIGGER: 'reward-burn-completion-trigger-topic',
    // reward-service -> novio-api: per-row ack after actually attempting the
    // DCB earn credit (success or failure) — lets DcbEarnedRewardsQueue know
    // the real outcome instead of assuming success once the forward publish
    // itself succeeded.
    DCB_EARN_ACK: 'reward-dcb-earn-ack-topic',
    // reward-service -> novio-api: per-batch ack after actually attempting
    // the SBM earn credit (success or failure).
    EARN_ACK: 'reward-earn-ack-topic',
    // reward-service -> novio-api: per-grant ack after actually attempting a
    // PROMO_EARN_CREDIT credit (success or failure) — shared by all three
    // callers (referral, admin promo upload, milestone bonus); novio-api
    // routes it by the sourceReference prefix each caller already sends.
    PROMO_EARN_ACK: 'reward-promo-earn-ack-topic',
    // novio-api -> reward-service: Airpay confirmed a refund for a voucher
    // purchase. novio-api only reports the fact (Payment domain); reward-
    // service decides internally whether that means transitioning an
    // ASSIGNED CustomerReward to REFUND_INITIATED or, if nothing was ever
    // assigned, treating it as a cancel — that decision depends entirely on
    // reward-service's own state, so it doesn't belong in novio-api anymore.
    PAYMENT_REFUND_CONFIRMED: 'reward-payment-refund-confirmed-topic',
    PAYMENT_TRANSACTION_SYNC: 'novio-payment-transaction-events',
    REWARD_BLOCK_LIST_SYNC: 'reward-block-list-sync',
    // novio-api -> reward-service: fire-and-forget cache update after an
    // invoice PDF is generated and uploaded to S3 — lets reward-service skip
    // regenerating it next time. Pure bookkeeping, no state decision; the
    // customer already has their PDF by the time this fires.
    INVOICE_DOCUMENT_SYNC: 'reward-invoice-document-sync-topic',
    // novio-api -> reward-service: gateway webhook outcome (payment success/
    // failure/timeout) for an OnArrival booking, since BookingTransaction now
    // lives here, not in customer-api — replaces the direct same-process
    // PaymentCallbackService calls AirpayService/PayuService used to make.
    BOOKING_PAYMENT_CALLBACK: 'reward-booking-payment-callback-topic',
    // Self-looping (reward-service produces and consumes): decouples the
    // inbound OnArrival webhook/notification HTTP endpoint from its actual
    // processing + retry, matching customer-api's original
    // OnArrivalWebhookQueue/OnArrivalNotificationQueue durable-retry design
    // (60s delay, up to WEBHOOK_MAX_RETRIES=5) instead of the single-attempt
    // sync processing this migration started with.
    ONARRIVAL_WEBHOOK: 'reward-onarrival-webhook-topic',
    ONARRIVAL_NOTIFICATION: 'reward-onarrival-notification-topic',
    // Same durable-retry restoration for the outbound direction (payment/
    // refund status notifications TO OnArrival's own API), matching
    // customer-api's original OnArrivalOutboundWebhookQueue (5 retries).
    ONARRIVAL_OUTBOUND_WEBHOOK: 'reward-onarrival-outbound-webhook-topic',
  },
  NOVIO_CUSTOMER_DETAILS: 'novio-customer-details-topic',
};

export enum KafkaErrorCodeEnum {
  KAFKA_TOPIC_ERROR = 'This server does not host this topic-partition',
}
