import router from '@adonisjs/core/services/router';
import { middleware } from '#start/kernel';

// Reconstructed after start/routes.ts was found overwritten down to a single
// debug route (the same incident as customer-api's own start/routes.ts
// earlier in this migration). Every path below is cross-checked against the
// real client call sites in customer-api (RewardServiceBurnClient,
// RewardServiceVoucherClient, RewardServiceReadClient, RewardServiceAdminClient)
// rather than guessed — those clients were never changed, so their expected
// paths are the authoritative source of truth for what this file must expose.
router.get('/', async () => {
  return { hello: 'world' };
});

router
  .group(() => {
    router.post('/burn/initiate', '#controllers/burn_transactions_controller.initiate');
    router.get('/burn/:id/status', '#controllers/burn_transactions_controller.status');
    router.post('/burn/:id/complete', '#controllers/burn_transactions_controller.complete');
    router.post('/burn/:id/cancel', '#controllers/burn_transactions_controller.cancel');
    router.post('/burn/:id/refund', '#controllers/burn_transactions_controller.refund');
    router.post('/burn/:id/mark-refund-initiated', '#controllers/burn_transactions_controller.markRefundInitiated');
    router.post(
      '/burn/:id/mark-onarrival-refund-initiated',
      '#controllers/burn_transactions_controller.markOnArrivalRefundInitiated',
    );
    router.post(
      '/burn/:id/update-refund-status-to-success',
      '#controllers/burn_transactions_controller.updateRefundStatusToSuccess',
    );
    router.post('/burn/:id/clawback', '#controllers/burn_transactions_controller.clawback');
    router.post('/burn/:id/convert-hold-to-spent', '#controllers/burn_transactions_controller.convertHoldToSpent');
    router.post('/burn/:id/refund-spent', '#controllers/burn_transactions_controller.refundSpent');
    router.post('/burn/:id/force-fully-refunded', '#controllers/burn_transactions_controller.forceFullyRefunded');

    router.get('/vouchers', '#controllers/voucher_catalog_controller.list');
    // Customer-facing (mobile) — renamed to mirror novio-api's existing
    // mobile-facing path segments exactly (customer/v1/reward/list,
    // .../voucher/details/:voucherId, .../voucher/purchased/details/:transactionId),
    // and customerId now comes from the X-Customer-Id header (gateway-injected
    // once live; set manually by any x-api-key-trusted caller until then),
    // never a query/path param — so a future gateway can forward these with
    // zero path-rewriting.
    router.get('/list', '#controllers/rewards_listing_controller.list');
    router.get('/voucher/details/:voucherId', '#controllers/voucher_catalog_controller.details');
    router.post('/vouchers/purchase/prepare', '#controllers/voucher_purchase_controller.prepare');
    router.post('/vouchers/purchase/initiate', '#controllers/voucher_purchase_controller.initiate');
    router.get('/vouchers/assignment/status', '#controllers/voucher_assignments_controller.status');
    router.get(
      '/voucher/purchased/details/:transactionId',
      '#controllers/voucher_assignments_controller.purchasedDetails',
    );
    router.post(
      '/vouchers/assignment/mark-refund-initiated',
      '#controllers/voucher_assignments_controller.markRefundInitiated',
    );
    router.post('/vouchers/assignment/retry-or-create', '#controllers/voucher_assignments_controller.retryOrCreate');
    router.get(
      '/vouchers/transaction-status/:orderId',
      '#controllers/voucher_assignments_controller.transactionStatus',
    );
    router.post(
      '/vouchers/initiate-refund/:orderId',
      '#controllers/voucher_assignments_controller.initiateRefund',
    );
    router.get('/customer-rewards/:id/for-invoice', '#controllers/voucher_assignments_controller.getForInvoice');
    router.get(
      '/customer-rewards/max-invoice-number',
      '#controllers/voucher_assignments_controller.maxInvoiceNumber',
    );
    router.post(
      '/customer-rewards/:id/assign-invoice-number',
      '#controllers/voucher_assignments_controller.assignInvoiceNumber',
    );
    router.post(
      '/customer-rewards/:id/set-invoice-document-id',
      '#controllers/voucher_assignments_controller.setInvoiceDocumentId',
    );

    router.get('/customers/:customerId/balance', '#controllers/rewards_read_controller.balance');
    router.get('/booking-transactions/by-transaction-id/:transactionId', '#controllers/rewards_read_controller.byTransactionId');
    router.get('/booking-transactions/batch', '#controllers/rewards_read_controller.batchByIds');
    router.get('/booking-transactions/reconciliation', '#controllers/rewards_read_controller.reconciliation');
    router.get(
      '/booking-transactions/pending-sbm-sync',
      '#controllers/rewards_read_controller.getBookingsPendingSbmSync',
    );
    router.get(
      '/rewards-transactions/:id/redemption-context',
      '#controllers/rewards_read_controller.getRewardsRedemptionContext',
    );
    router.post(
      '/rewards-transactions/:id/mark-sbm-coin-usage-synced',
      '#controllers/rewards_read_controller.markSbmCoinUsageSynced',
    );
    router.get('/booking-transactions/:id', '#controllers/rewards_read_controller.byId');
    router.get('/customers/:customerId/completed-booking-count', '#controllers/rewards_read_controller.completedBookingCount');
    router.post('/booking-transactions/:id/finalize-coins-earned', '#controllers/rewards_read_controller.finalizeCoinsEarned');
    // Customer-facing (mobile) — same rename/header rationale as above.
    router.get('/wallet/details', '#controllers/wallet_details_controller.show');
    router.get('/discovery-wallet-details', '#controllers/wallet_details_controller.discovery');
    router.get('/customers/:customerId/monthly-earned', '#controllers/rewards_read_controller.monthlyEarned');
    router.get(
      '/customers/:customerId/current-month-coin-spent',
      '#controllers/rewards_read_controller.currentMonthCoinSpent',
    );
    router.get(
      '/customers/:customerId/coins-used-and-expired',
      '#controllers/rewards_read_controller.coinsUsedAndExpired',
    );
    router.get('/transaction/history', '#controllers/rewards_transaction_history_controller.index');
    router.get(
      '/customers/:customerId/has-rewards-summary-bucket',
      '#controllers/burn_transactions_controller.hasRewardsSummaryBucket',
    );

    router.post('/rewards-summary/backfill', '#controllers/rewards_summary_backfill_controller.backfill');
    router.get('/admin/customer-reward-report', '#controllers/customer_reward_report_controller.index');
    router.get(
      '/admin/reports/failed-rewards-assignment',
      '#controllers/rewards_admin_reports_controller.failedRewardsAssignment',
    );
    router.get(
      '/admin/reports/pending-rewards-status-update',
      '#controllers/rewards_admin_reports_controller.pendingRewardsStatusUpdate',
    );
    router.get(
      '/admin/reports/customers-with-coins-on-hold',
      '#controllers/rewards_admin_reports_controller.customersWithCoinsOnHold',
    );

    // Admin-facing — same single /reward/v1 prefix as everything else above
    // (one routing rule for a future gateway, not a separate one per group).
    // customerId stays a path param here — the subject an admin is looking
    // up, not the caller's own identity — see admin_rewards_controller.ts's
    // doc comment. "vouchers" (plural) restored to match what this route was
    // actually called before today's rename attempt.
    router.get('/admin/vouchers/:customerId', '#controllers/admin_rewards_controller.list');
    router.get('/admin/coins/:customerId', '#controllers/admin_rewards_controller.coins');
  })
  .prefix('/reward/v1')
  .use(middleware.auth());

// OnArrival partner routes — ported from customer-api's start/routes/on-arrival/v1.ts,
// onArrivalApiKeyAuth-gated subset only (see onarrival_controller.ts header comment
// for what's deliberately NOT ported here and stays customer-api-owned).
router
  .group(() => {
    router.get('/payment/status', '#controllers/onarrival_controller.getPaymentStatus');
    router.get('/refund', '#controllers/onarrival_controller.getRefundDetails');
    router.post('/refund/initiate', '#controllers/onarrival_controller.initiateRefund');
    // Migrated with the booking orchestration they drive — see
    // onarrival_webhook_service.ts / onarrival_notification_service.ts.
    router.post('/webhooks', '#controllers/onarrival_controller.handleWebhook');
    router.post('/notifications', '#controllers/onarrival_controller.handleNotification');
  })
  .prefix('/onarrival/v1')
  .use(middleware.onArrivalApiKeyAuth());

// payment/init migrated here — OnArrival's backend calls this directly now,
// authenticated via the same self-signed JWT customer-api's getToken mints
// (verify-only on this side; see onarrival_jwt_service.ts).
router
  .group(() => {
    router.post('/payment/init', '#controllers/onarrival_controller.initiatePayment');
  })
  .prefix('/onarrival/v1')
  .use(middleware.onArrivalJwtAuth());

router
  .post('/onarrival/v1/transaction-status', '#controllers/onarrival_controller.getTransactionStatus')
  .use(middleware.auth());
