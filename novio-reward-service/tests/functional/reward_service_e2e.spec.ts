import { test } from '@japa/runner';
import RewardsTransactionService from '#services/rewards_transaction_service';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';
import RewardsReadService from '#services/rewards_read_service';
import RewardsTransaction from '#models/rewards_transaction';
import RewardsSummary from '#models/rewards_summary';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';
import CustomerReward from '#models/customer_reward';
import RewardsAssignmentQueueLog from '#models/rewards_assignment_queue_log';
import CustomerCardTierCache from '#models/customer_card_tier_cache';
import VoucherMaster from '#models/voucher_master';
import { CustomerCardTierHandler } from '#kafkaHandler/customer_card_tier_handler';
import { BurnCancelHandler } from '#kafkaHandler/burn_cancel_handler';
import VoucherPricingService from '#services/voucher_pricing_service';
import {
  RewardsSourceEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from '#contracts/enums/rewards';
import { OliveUserTransactionType } from '#contracts/enums/olive_upi';
import {
  RewardsAssignmentStatusEnum,
  RewardsStatusEnum,
  VoucherPartnerEnum,
} from '#contracts/enums/vouchers';

test.group('Rewards Service End-to-End Verification', (group) => {
  const testCustomerId = 888888;
  const testUpiTxnId = `TEST_UPI_${Date.now()}`;
  const testOrderId = `TEST_ORDER_${Date.now()}`;

  group.teardown(async () => {
    // Clean up all test data for isolation
    await CustomerCardTierCache.query().where('customerId', testCustomerId).delete();
    await CustomerReward.query().where('customerId', testCustomerId).delete();
    await RewardsAssignmentQueueLog.query().where('customerId', testCustomerId).delete();
    const txns = await RewardsTransaction.query().where('customerId', testCustomerId);
    const txnIds = txns.map((t) => t.id);
    if (txnIds.length) {
      await RewardsTransactionBreakup.query().whereIn('rewardsTransactionId', txnIds).delete();
      await RewardsTransaction.query().whereIn('id', txnIds).delete();
    }
    await RewardsSummary.query().where('customerId', testCustomerId).delete();
  });

  test('1. EARN: UPI coin credit, idempotency check, and daily cap clamping', async ({ assert }) => {
    // Step 1: Initial credit of 40 coins
    await RewardsTransactionService.creditNovioCoinsForOliveUpiTransaction({
      customerId: testCustomerId,
      novioCoins: 40,
      userType: OliveUserTransactionType.P2M,
      upiTransactionId: testUpiTxnId,
      transactionPurpose: RewardsTransactionPurposeEnum.UPI_P2M_EARNED,
      coinsLimit: 100,
    });

    const txn = await RewardsTransaction.query()
      .where({ customerId: testCustomerId, upiTransactionId: testUpiTxnId })
      .first();

    assert.isNotNull(txn);
    assert.equal(txn!.coins, 40);
    assert.equal(txn!.status, RewardsTransactionStatusEnum.COMPLETED);
    assert.equal(txn!.type, RewardsTransactionTypeEnum.CREDIT);

    const summary = await RewardsSummary.query()
      .where({ customerId: testCustomerId, source: RewardsSourceEnum.UPI })
      .first();

    assert.isNotNull(summary);
    assert.equal(summary!.coins, 40);

    // Step 2: Idempotency - re-credit with the same upiTransactionId should do nothing
    await RewardsTransactionService.creditNovioCoinsForOliveUpiTransaction({
      customerId: testCustomerId,
      novioCoins: 40,
      userType: OliveUserTransactionType.P2M,
      upiTransactionId: testUpiTxnId,
      transactionPurpose: RewardsTransactionPurposeEnum.UPI_P2M_EARNED,
      coinsLimit: 100,
    });

    const txnCounts = await RewardsTransaction.query()
      .where({ customerId: testCustomerId, upiTransactionId: testUpiTxnId })
      .count('* as total');

    assert.equal(Number((txnCounts[0] as unknown as { $extras: { total: string } }).$extras.total), 1);

    // Step 3: Daily cap clamp - limit is 100, already earned 40. Asking for 80 should be clamped to 60.
    const secondUpiTxnId = `TEST_UPI_2_${Date.now()}`;
    await RewardsTransactionService.creditNovioCoinsForOliveUpiTransaction({
      customerId: testCustomerId,
      novioCoins: 80,
      userType: OliveUserTransactionType.P2M,
      upiTransactionId: secondUpiTxnId,
      transactionPurpose: RewardsTransactionPurposeEnum.UPI_P2M_EARNED,
      coinsLimit: 100,
    });

    const secondTxn = await RewardsTransaction.query()
      .where({ customerId: testCustomerId, upiTransactionId: secondUpiTxnId })
      .first();

    assert.isNotNull(secondTxn);
    assert.equal(secondTxn!.coins, 60); // Clamped from 80 to 60

    await summary!.refresh();
    assert.equal(summary!.coins, 100); // 40 + 60 = 100
  });

  test('2. EARN: Bank SFTP batch summing and same-day reversal', async ({ assert }) => {
    const today = new Date();

    // Credit 50 SBM coins
    await RewardsTransactionService.creditRewardsTransaction({
      customerId: testCustomerId,
      source: RewardsSourceEnum.SBM,
      coins: 50,
      type: RewardsTransactionTypeEnum.CREDIT,
      purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
      earnedDate: today,
    });

    let sbmSummary = await RewardsSummary.query()
      .where({ customerId: testCustomerId, source: RewardsSourceEnum.SBM })
      .first();
    assert.equal(sbmSummary!.coins, 50);

    // Corrected resend: revert same-day earn and credit 80 coins
    await RewardsTransactionService.revertRewardsEarnedTransactions({
      customerId: testCustomerId,
      source: RewardsSourceEnum.SBM,
      earnedDate: today,
    });

    await sbmSummary!.refresh();
    assert.equal(sbmSummary!.coins, 0); // Summary reverted

    await RewardsTransactionService.creditRewardsTransaction({
      customerId: testCustomerId,
      source: RewardsSourceEnum.SBM,
      coins: 80,
      type: RewardsTransactionTypeEnum.CREDIT,
      purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
      earnedDate: today,
    });

    await sbmSummary!.refresh();
    assert.equal(sbmSummary!.coins, 80); // New updated total
  });

  test('3. EARN: Promo bucket creation with start and end dates', async ({ assert }) => {
    const startDate = new Date();
    const endDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await RewardsTransactionService.creditPromoRewardsTransaction({
      customerId: testCustomerId,
      coins: 50,
      source: 'Referral Bonus',
      startDate,
      endDate,
    });

    const promoSummary = await RewardsSummary.query()
      .where({ customerId: testCustomerId, type: 'PROMOTIONAL' })
      .first();

    assert.isNotNull(promoSummary);
    assert.equal(promoSummary!.coins, 50);
    assert.isNotNull(promoSummary!.startDate);
    assert.isNotNull(promoSummary!.endDate);
  });

  test('4. READ: Live customer balance across regular and promotional buckets', async ({ assert }) => {
    const balance = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);

    // Regular coins: 100 (UPI) + 80 (SBM) = 180
    assert.equal(balance.coins, 180);
    // Promo coins: 50
    assert.equal(balance.promoCoins, 50);
  });

  test('5. BURN: Two-Phase Commit (HOLD -> Cancel -> HOLD -> SPENT) with Promo priority', async ({ assert }) => {
    // Total coins = 180 regular + 50 promo = 230 available
    // Initiate burn for 70 coins. Should take 50 from Promo first, and 20 from regular.
    const { rewardsTransactionId } = await RewardsBurnTransactionService.initiateRewardPurchaseTransaction({
      customerId: testCustomerId,
      coins: 70,
      voucherId: 'TEST_VOUCHER_1',
    });

    assert.isNumber(rewardsTransactionId);

    const burnTxn = await RewardsTransaction.findOrFail(rewardsTransactionId);
    assert.equal(burnTxn.status, RewardsTransactionStatusEnum.IN_PROGRESS);
    assert.equal(burnTxn.type, RewardsTransactionTypeEnum.DEBIT);

    const promoSummary = await RewardsSummary.query()
      .where({ customerId: testCustomerId, type: 'PROMOTIONAL' })
      .first();
    assert.equal(promoSummary!.hold, 50); // All 50 promo coins put on hold

    // Step 2: Cancel purchase -> hold should be released back to 0
    await RewardsBurnTransactionService.cancelRewardTransaction(rewardsTransactionId);

    const cancelledTxn = await RewardsTransaction.findOrFail(rewardsTransactionId);
    assert.equal(cancelledTxn.status, RewardsTransactionStatusEnum.FAILED);
    assert.isTrue(cancelledTxn.isCoinsRefunded);

    await promoSummary!.refresh();
    assert.equal(promoSummary!.hold, 0); // Released from hold!

    // Step 3: Initiate again and complete
    const { rewardsTransactionId: newTxnId } = await RewardsBurnTransactionService.initiateRewardPurchaseTransaction({
      customerId: testCustomerId,
      coins: 60,
      voucherId: 'TEST_VOUCHER_2',
    });

    await RewardsBurnTransactionService.completeRewardPurchaseTransaction(newTxnId);

    const completedTxn = await RewardsTransaction.findOrFail(newTxnId);
    assert.equal(completedTxn.status, RewardsTransactionStatusEnum.COMPLETED);

    await promoSummary!.refresh();
    assert.equal(promoSummary!.hold, 0);
    assert.equal(promoSummary!.spent, 50); // Promo coins moved to spent
  });

  test('6. VOUCHER Safeguards: Priority 1 atomic claim lock and Priority 2 UNIQUE order_id constraint', async ({
    assert,
  }) => {
    // Priority 1 Test: Queue log with FOR UPDATE SKIP LOCKED
    const queueLog = await RewardsAssignmentQueueLog.create({
      customerId: testCustomerId,
      voucherId: 'TEST_VOUCHER_3',
      transactionId: 999991,
      voucherPartner: VoucherPartnerEnum.HUBBLE,
      retryCount: 0,
      assignmentStatus: RewardsAssignmentStatusEnum.IN_PROGRESS,
    });

    const claimed = await RewardsAssignmentQueueLog.query()
      .where('id', queueLog.id)
      .where('processed', false)
      .forUpdate()
      .skipLocked()
      .first();

    assert.isNotNull(claimed);
    assert.equal(claimed!.id, queueLog.id);

    // Priority 2 Test: UNIQUE constraint on order_id
    await CustomerReward.create({
      customerId: testCustomerId,
      voucherId: 'TEST_VOUCHER_3',
      transactionId: 999991,
      rewardTransactionId: 1,
      transactionStatus: 'SUCCESS',
      status: RewardsStatusEnum.ASSIGNED,
      amount: 500,
      coins: 50,
      orderId: testOrderId,
      isDeleted: false,
    });

    // Attempting to insert a duplicate with the same orderId MUST throw a PostgreSQL 23505 unique violation!
    let duplicateRejected = false;
    try {
      await CustomerReward.create({
        customerId: testCustomerId,
        voucherId: 'TEST_VOUCHER_3',
        transactionId: 999992,
        rewardTransactionId: 2,
        transactionStatus: 'SUCCESS',
        status: RewardsStatusEnum.ASSIGNED,
        amount: 500,
        coins: 50,
        orderId: testOrderId, // SAME orderId!
        isDeleted: false,
      });
    } catch (error: any) {
      // Postgres unique violation code is 23505
      if (error?.code === '23505' || String(error).includes('unique')) {
        duplicateRejected = true;
      }
    }

    assert.isTrue(duplicateRejected, 'PostgreSQL UNIQUE(order_id) constraint rejected duplicate orderId');
  });

  test('7. CARD TIER: Local CustomerCardTierCache event sync and zero-HTTP pricing tier resolution', async ({
    assert,
  }) => {
    const handler = new CustomerCardTierHandler();

    // Simulate incoming Kafka event from novio-customer-details-topic
    const eventProcessed = await handler.process({
      customerId: testCustomerId,
      novioCode: `NOVIO_${testCustomerId}`,
      cardIssuedDate: '2026-01-10T00:00:00.000Z',
      cardSummary: {
        sbm: {
          cardIssued: true,
          creditCardThreshold: 10000,
          cardClosed: false,
        },
        dcb: {
          cardIssued: false,
        },
        yesBank: {
          isCardIssued: false,
        },
        iob: {
          isCardIssued: true,
          fdAmount: 15000,
        },
      },
    });

    assert.isTrue(eventProcessed);

    // Verify record was upserted into tbl_customer_card_tier_cache
    const cachedRecord = await CustomerCardTierCache.query().where('customerId', testCustomerId).first();
    assert.isNotNull(cachedRecord);
    assert.equal(cachedRecord!.novioCode, `NOVIO_${testCustomerId}`);
    assert.isTrue(cachedRecord!.cardSummary.sbm?.cardIssued);
    assert.equal(cachedRecord!.cardSummary.sbm?.creditCardThreshold, 10000);
    assert.equal(cachedRecord!.cardSummary.iob?.fdAmount, 15000);

    // Call VoucherPricingService.getCardTier — MUST read from local table with 0 HTTP calls!
    const resolvedTierSummary = await VoucherPricingService.getCardTier(testCustomerId);
    assert.isTrue(resolvedTierSummary.sbm.cardIssued);
    assert.equal(resolvedTierSummary.sbm.creditCardThreshold, 10000);
    assert.isTrue(resolvedTierSummary.iob.isCardIssued);
    assert.equal(resolvedTierSummary.iob.fdAmount, 15000);

    // Verify discount tier resolves to TIER_10K (highest tier)
    const pricingTier = VoucherPricingService.getCustomerPricingTier(resolvedTierSummary);
    assert.equal(pricingTier, '10K');
  });

  test('8. BURN CANCEL: Asynchronous Kafka cancel releases coins from HOLD back to available balance', async ({
    assert,
  }) => {
    // Step 1: Initiate a purchase burn of 30 coins
    const { rewardsTransactionId } = await RewardsBurnTransactionService.initiateRewardPurchaseTransaction({
      customerId: testCustomerId,
      coins: 30,
      voucherId: 'TEST_VOUCHER_CANCEL',
    });

    const initialTxn = await RewardsTransaction.findOrFail(rewardsTransactionId);
    assert.equal(initialTxn.status, RewardsTransactionStatusEnum.IN_PROGRESS);

    // Verify coins are placed on HOLD across customer summaries
    const summariesBefore = await RewardsSummary.query().where('customerId', testCustomerId);
    const totalHoldBefore = summariesBefore.reduce((acc, s) => acc + (s.hold ?? 0), 0);
    assert.isTrue(totalHoldBefore >= 30);

    // Step 2: Simulate payment failure by consuming reward-burn-cancel-topic via BurnCancelHandler
    const cancelHandler = new BurnCancelHandler();
    const processed = await cancelHandler.process({
      rewardsTransactionId,
      isReprocess: false,
    });
    assert.isTrue(processed);

    // Step 3: Verify transaction flipped to FAILED and coins were refunded/released
    const cancelledTxn = await RewardsTransaction.findOrFail(rewardsTransactionId);
    assert.equal(cancelledTxn.status, RewardsTransactionStatusEnum.FAILED);
    assert.isTrue(cancelledTxn.isCoinsRefunded);

    // Verify HOLD was released back to 0 across all summaries
    const summariesAfter = await RewardsSummary.query().where('customerId', testCustomerId);
    const totalHoldAfter = summariesAfter.reduce((acc, s) => acc + (s.hold ?? 0), 0);
    assert.equal(totalHoldAfter, 0);
  });

  test('9. ZERO-COIN BURN: Pure-cash/non-carded purchase allows coins: 0, rejects negative coins, and completes cleanly', async ({
    assert,
  }) => {
    const { default: BurnTransactionsController } = await import('#controllers/burn_transactions_controller');
    const controller = new BurnTransactionsController();
    const orderId0 = `TEST_ORDER_ZERO_${Date.now()}`;

    // Step 1: Initiate with coins: 0 (pure-cash purchase)
    let initiateStatus = 0;
    let initiateBody: { rewardsTransactionId: number } | null = null;
    await controller.initiate({
      request: {
        body: () => ({
          customerId: testCustomerId,
          coins: 0,
          voucherId: 'TEST_VOUCHER_CASH',
          orderId: orderId0,
        }),
      } as any,
      response: {
        status: (s: number) => {
          initiateStatus = s;
          return {
            send: (b: any) => {
              initiateBody = b;
            },
          };
        },
      } as any,
    } as any);

    assert.equal(initiateStatus, 201);
    assert.isNotNull(initiateBody);
    assert.isNumber(initiateBody!.rewardsTransactionId);

    const zeroTxn = await RewardsTransaction.findOrFail(initiateBody!.rewardsTransactionId);
    assert.equal(zeroTxn.coins, 0);
    assert.equal(zeroTxn.status, RewardsTransactionStatusEnum.IN_PROGRESS);

    // Verify 0 hold was placed on summaries
    const summary = await RewardsSummary.query().where('customerId', testCustomerId).first();
    if (summary) {
      assert.equal(summary.hold ?? 0, 0);
    }

    // Step 2: Complete the 0-coin purchase
    let completeStatus = 0;
    await controller.complete({
      params: { id: zeroTxn.id },
      response: {
        status: (s: number) => ({
          send: () => {
            completeStatus = s;
          },
        }),
      } as any,
    } as any);

    assert.equal(completeStatus, 200);
    await zeroTxn.refresh();
    assert.equal(zeroTxn.status, RewardsTransactionStatusEnum.COMPLETED);

    // Step 3: Negative coins must be rejected by validator
    let errorThrown = false;
    try {
      await controller.initiate({
        request: {
          body: () => ({
            customerId: testCustomerId,
            coins: -20,
            voucherId: 'TEST_VOUCHER_NEG',
          }),
        } as any,
        response: {
          status: () => ({ send: () => {} }),
        } as any,
      } as any);
    } catch (err: any) {
      errorThrown = true;
      assert.isTrue(Array.isArray(err.messages));
      assert.equal(err.messages[0].rule, 'min');
    }
    assert.isTrue(errorThrown);

    // Clean up
    await zeroTxn.delete();
  });

  test('10. ADMIN VOUCHER HISTORY: Paginated list returns customer rewards with payment transaction enrichment', async ({
    assert,
  }) => {
    const { default: AdminRewardsController } = await import('#controllers/admin_rewards_controller');
    const controller = new AdminRewardsController();

    let status = 0;
    let body: any = null;

    await controller.list({
      params: { customerId: 1707886611121867 },
      request: {
        qs: () => ({ page: 1, limit: 5 }),
        header: () => undefined,
      } as any,
      response: {
        status: (s: number) => {
          status = s;
          return {
            send: (b: any) => {
              body = b;
            },
          };
        },
      } as any,
    } as any);

    assert.equal(status, 200);
    assert.isNotNull(body);
    assert.isNotNull(body.meta);
    assert.isArray(body.data);
    if (body.data.length > 0) {
      const firstRow = body.data[0];
      assert.isNumber(firstRow.id);
      assert.equal(firstRow.customerId, 1707886611121867);
      assert.isString(firstRow.voucherId);
      assert.isNumber(firstRow.coins);
      assert.isNumber(firstRow.amount);
      assert.isString(firstRow.createdAt);
      assert.isNumber(firstRow.transactionId);
    }
  });

  test('11. AIRPAY REFUND KAFKA: PaymentRefundConfirmedHandler cancels unassigned checkouts and initiates refund for assigned rewards', async ({
    assert,
  }) => {
    const { PaymentRefundConfirmedHandler } = await import('#kafkaHandler/payment_refund_confirmed_handler');
    const handler = new PaymentRefundConfirmedHandler();

    // Case 1: No CustomerReward exists (Abandoned/cancelled checkout)
    const { rewardsTransactionId: txnId1 } = await RewardsBurnTransactionService.initiateRewardPurchaseTransaction({
      customerId: testCustomerId,
      coins: 0,
      orderId: `TEST_REFUND_NO_CR_${Date.now()}`,
    });

    const processed1 = await handler.process({ rewardsTransactionId: txnId1 });
    assert.isTrue(processed1);

    const txn1 = await RewardsTransaction.findOrFail(txnId1);
    assert.equal(txn1.status, RewardsTransactionStatusEnum.FAILED);

    // Case 2: CustomerReward exists on a genuinely COMPLETED purchase
    const { rewardsTransactionId: txnId2 } = await RewardsBurnTransactionService.initiateRewardPurchaseTransaction({
      customerId: testCustomerId,
      coins: 0,
      orderId: `TEST_REFUND_WITH_CR_${Date.now()}`,
    });

    // Drive transaction to COMPLETED (matching real production flow when voucher is assigned)
    await RewardsBurnTransactionService.completeRewardPurchaseTransaction(txnId2);
    const completedTxn = await RewardsTransaction.findOrFail(txnId2);
    assert.equal(completedTxn.status, RewardsTransactionStatusEnum.COMPLETED);

    const cr = await CustomerReward.create({
      customerId: testCustomerId,
      voucherId: 'TEST_VOUCHER_REFUND',
      transactionId: 999999,
      rewardTransactionId: txnId2,
      transactionStatus: 'SUCCESS',
      status: RewardsStatusEnum.ASSIGNED,
      amount: 500,
      coins: 0,
      orderId: `TEST_ORDER_CR_${Date.now()}`,
      isDeleted: false,
    });

    const processed2 = await handler.process({ rewardsTransactionId: txnId2 });
    assert.isTrue(processed2);

    await cr.refresh();
    const txn2 = await RewardsTransaction.findOrFail(txnId2);
    assert.equal(cr.status, RewardsStatusEnum.REFUND_INITIATED);
    assert.equal(txn2.status, RewardsTransactionStatusEnum.REFUND_INITIATED);

    // Clean up
    await cr.delete();
    await txn1.delete();
    await txn2.delete();
  });

  test('12. VOUCHER ASSIGNMENT SUCCESS: Kafka event-carried state transfer, QwikCilver partner assignment, and HOLD -> SPENT transition', async ({
    assert,
  }) => {
    const { VoucherAssignmentTriggerHandler } = await import('#kafkaHandler/voucher_assignment_trigger_handler');
    const { default: QwikCilverService } = await import('#libraries/qwikcilver/index');

    const testVoucherId = 'Zomato_QC_1_500';
    const testTxnId = 999888200;

    // Seed VoucherMaster so the assignment flow can resolve the voucher
    await VoucherMaster.updateOrCreate(
      { id: testVoucherId },
      {
        id: testVoucherId,
        header: 'Zomato Voucher',
        subHeader: null,
        brandName: 'Zomato',
        denomination: 500,
        isActive: true,
        partner: VoucherPartnerEnum.QWIKCILVER,
        productCode: 'ZOMATO_500',
        uatProductCode: 'ZOMATO_500_UAT',
        title: 'Zomato ₹500 Voucher',
        productDescription: 'Test voucher',
        coins: 20,
        amount: 500,
        savings: 480,
        logo: 'https://example.com/zomato.png',
        termsAndConditions: { points: ['Test T&C'] },
        steps: { points: ['Test step'] },
        groupId: 'zomato_group',
        redemptionLink: 'https://zomato.com',
        taxAndCharges: null,
        voucherBanner: 'https://example.com/banner.png',
        voucherCardBanner: null,
        category: 'FOOD' as any,
        order: 1,
        costToCredilio: 450,
        monthlyDenominationRedemptionLimit: 5,
      },
    );

    // Step 1: Initiate coin burn (HOLD 20 coins)
    const { rewardsTransactionId } = await RewardsBurnTransactionService.initiateRewardPurchaseTransaction({
      customerId: testCustomerId,
      coins: 20,
      voucherId: testVoucherId,
      orderId: `test_order_qc_${Date.now()}`,
    });

    const burnTxn = await RewardsTransaction.findOrFail(rewardsTransactionId);
    assert.equal(burnTxn.status, RewardsTransactionStatusEnum.IN_PROGRESS);

    // Step 2: Stub QwikCilver partner call with real partner response fixture
    const originalMethod = QwikCilverService.qwikCilverVoucherAssignment;
    const mockPartnerResponse = {
      status: 'COMPLETE',
      orderId: `QC_ORDER_${Date.now()}`,
      referenceNo: `QC_REF_${Date.now()}`,
      cards: [
        {
          sku: 'TEST_QC_PROD',
          cardId: 987654,
          cardPin: 'PINETEST99999',
          validity: '2026-12-31T00:00:00+05:30',
          amount: '500.00',
          labels: {
            cardNumber: '',
            cardPin: 'Voucher Code',
            activationCode: '',
            samsungWalletLabel: '',
            sequenceNumber: '',
            validity: 'Validity',
          },
          recipientDetails: {
            name: 'Suraj P',
            mobileNumber: '+916854242468',
            delivery: { mode: 'API' },
          },
        },
      ],
    };

    QwikCilverService.qwikCilverVoucherAssignment = async () => ({
      success: true,
      response: mockPartnerResponse as any,
    });

    try {
      // Step 3: Simulate Kafka event consumed with profile attached
      const handler = new VoucherAssignmentTriggerHandler();
      const handled = await handler.process({
        customerId: testCustomerId,
        voucherId: testVoucherId,
        transactionId: testTxnId,
        voucherPartner: VoucherPartnerEnum.QWIKCILVER,
        rewardTransactionId: rewardsTransactionId,
        customerName: 'Suraj P',
        mobileNumber: '6854242468',
      });

      assert.isTrue(handled);

      // Step 4: Verify CustomerReward was created and ASSIGNED
      const cr = await CustomerReward.query().where({ transactionId: testTxnId }).first();
      assert.isNotNull(cr);
      assert.equal(cr!.status, RewardsStatusEnum.ASSIGNED);
      assert.equal((cr!.redemptionDetails?.cardPin as any)?.value, 'PINETEST99999');
      assert.equal((cr!.redemptionDetails?.validity as any)?.value, '2026-12-31T00:00:00+05:30');
      assert.equal(cr!.meta?.responseOrderId, mockPartnerResponse.orderId);

      // Step 5: Verify RewardsTransaction moved to COMPLETED
      await burnTxn.refresh();
      assert.equal(burnTxn.status, RewardsTransactionStatusEnum.COMPLETED);

      // Step 6: Verify Queue log recorded profile and VOUCHER_ASSIGNED status
      const queueLog = await RewardsAssignmentQueueLog.query().where({ transactionId: testTxnId }).first();
      assert.isNotNull(queueLog);
      assert.equal(queueLog!.customerName, 'Suraj P');
      assert.equal(queueLog!.mobileNumber, '6854242468');
      assert.equal(queueLog!.assignmentStatus, RewardsAssignmentStatusEnum.VOUCHER_ASSIGNED);
      assert.isTrue(queueLog!.processed);
      assert.isFalse(queueLog!.error);

      // Clean up test data
      await cr!.delete();
      await queueLog!.delete();
      const breakups = await RewardsTransactionBreakup.query().where('rewardsTransactionId', rewardsTransactionId);
      for (const b of breakups) await b.delete();
      await burnTxn.delete();
      await VoucherMaster.query().where('id', testVoucherId).delete();
    } finally {
      QwikCilverService.qwikCilverVoucherAssignment = originalMethod;
    }
  });
});

