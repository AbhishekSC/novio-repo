import { test } from '@japa/runner';
import RewardsTransaction from '#models/rewards_transaction';
import RewardsSummary from '#models/rewards_summary';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';
import EarnedRewardsQueueLog from '#models/earned_rewards_queue_log';
import CustomerCardTierCache from '#models/customer_card_tier_cache';
import { EarnedRewardsHandler } from '#kafkaHandler/earned_rewards_handler';
import { DcbEarnedRewardsHandler } from '#kafkaHandler/dcb_earned_rewards_handler';
import { EarnCreditHandler } from '#kafkaHandler/earn_credit_handler';
import { PromoEarnCreditHandler } from '#kafkaHandler/promo_earn_credit_handler';
import RewardsReadService from '#services/rewards_read_service';
import VoucherPricingService from '#services/voucher_pricing_service';
import {
  RewardsSourceEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from '#contracts/enums/rewards';

test.group('EARN Pipelines & Customer Tier Verification', (group) => {
  const testCustomerId = 777001;
  const todayIso = new Date().toISOString().slice(0, 10);

  group.each.teardown(async () => {
    await CustomerCardTierCache.query().where('customerId', testCustomerId).delete();
    await EarnedRewardsQueueLog.query().where('customerId', testCustomerId).delete();
    const txns = await RewardsTransaction.query().where('customerId', testCustomerId);
    const txnIds = txns.map((t) => t.id);
    if (txnIds.length) {
      await RewardsTransactionBreakup.query().whereIn('rewardsTransactionId', txnIds).delete();
      await RewardsTransaction.query().whereIn('id', txnIds).delete();
    }
    await RewardsSummary.query().where('customerId', testCustomerId).delete();
  });

  test('1. SBM SFTP EARN: points summing per cardholder, queue log recording, and same-day reversal netting', async ({
    assert,
  }) => {
    const handler = new EarnedRewardsHandler();
    const sourceRef = `SBM_SFTP_BATCH_${Date.now()}`;

    // SFTP row provides an array of transaction point values (e.g. 15, 25, 10 -> total 50 coins)
    const success = await handler.process({
      customerId: testCustomerId,
      source: RewardsSourceEnum.SBM,
      earnedDate: todayIso,
      sourceReference: sourceRef,
      payload: {
        points_type: [{ value: 15 }, { value: 25 }, { value: 10 }],
      },
    });

    assert.isTrue(success);

    // Verify queue log recorded
    const queueLog = await EarnedRewardsQueueLog.query()
      .where({ customerId: testCustomerId, sourceReference: sourceRef })
      .first();
    assert.isNotNull(queueLog);
    assert.isTrue(queueLog!.processed);
    assert.isFalse(queueLog!.error);

    // Verify initial credit of 50 coins
    let summary = await RewardsSummary.query()
      .where({ customerId: testCustomerId, source: RewardsSourceEnum.SBM })
      .first();
    assert.isNotNull(summary);
    assert.equal(summary!.coins, 50);
    assert.equal(summary!.balance, 50);

    // Idempotency: exact same Kafka event delivery must be skipped cleanly
    const replayed = await handler.process({
      customerId: testCustomerId,
      source: RewardsSourceEnum.SBM,
      earnedDate: todayIso,
      sourceReference: sourceRef,
      payload: {
        points_type: [{ value: 15 }, { value: 25 }, { value: 10 }],
      },
    });
    assert.isTrue(replayed);

    await summary!.refresh();
    assert.equal(summary!.coins, 50, 'Coins must not be duplicated on replay');

    // Corrected resend for the same day (e.g. updated total = 75 coins)
    // Real logic: reverts previous same-day earn and replaces with 75
    const correctedRef = `SBM_SFTP_BATCH_CORRECTED_${Date.now()}`;
    await handler.process({
      customerId: testCustomerId,
      source: RewardsSourceEnum.SBM,
      earnedDate: todayIso,
      sourceReference: correctedRef,
      payload: {
        points_type: [{ value: 35 }, { value: 40 }],
      },
    });

    await summary!.refresh();
    assert.equal(summary!.coins, 75, 'Same-day resend must net and replace previous earn');
  });

  test('2. DCB SFTP EARN: scoped revert-and-replace by transactionId + entityId', async ({ assert }) => {
    const handler = new DcbEarnedRewardsHandler();
    const dcbTxnId = `DCB_TXN_${Date.now()}`;
    const dcbEntityId = `DCB_ENT_998877`;

    // Step 1: Initial DCB SFTP row credit of 120 coins
    await handler.process({
      customerId: testCustomerId,
      earnedDate: todayIso,
      coins: 120,
      dcbTransactionId: dcbTxnId,
      dcbEntityId: dcbEntityId,
      rowId: 54321,
      meta: { bankRemarks: 'DCB monthly spend' },
    });

    let summary = await RewardsSummary.query()
      .where({ customerId: testCustomerId, source: RewardsSourceEnum.DCB })
      .first();
    assert.isNotNull(summary);
    assert.equal(summary!.coins, 120);

    const initialTxn = await RewardsTransaction.query()
      .where({ customerId: testCustomerId, dcbTransactionId: dcbTxnId, dcbEntityId: dcbEntityId })
      .first();
    assert.isNotNull(initialTxn);
    assert.equal(initialTxn!.coins, 120);
    assert.equal(initialTxn!.status, RewardsTransactionStatusEnum.COMPLETED);

    // Step 2: Corrected DCB row for the same transactionId + entityId (e.g. adjustment to 180 coins)
    // Must revert the 120 and credit 180 (total summary balance becomes 180, not 300)
    await handler.process({
      customerId: testCustomerId,
      earnedDate: todayIso,
      coins: 180,
      dcbTransactionId: dcbTxnId,
      dcbEntityId: dcbEntityId,
      rowId: 54322,
      meta: { bankRemarks: 'DCB adjusted spend' },
    });

    await summary!.refresh();
    assert.equal(summary!.coins, 180, 'DCB scoped revert-and-replace must replace with adjusted 180 coins');
  });

  test('3. IOB Webhook EARN: direct ledger credit with BANKING_CREDIT_CARD_REWARDS', async ({ assert }) => {
    const handler = new EarnCreditHandler();

    await handler.process({
      customerId: testCustomerId,
      source: RewardsSourceEnum.IOB,
      coins: 200,
      type: RewardsTransactionTypeEnum.CREDIT,
      purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
      earnedDate: todayIso,
      sourceReference: `IOB_WEBHOOK_${Date.now()}`,
      earnedRewardsQueueLogId: 1,
    });

    const summary = await RewardsSummary.query()
      .where({ customerId: testCustomerId, source: RewardsSourceEnum.IOB })
      .first();
    assert.isNotNull(summary);
    assert.equal(summary!.coins, 200);

    const txn = await RewardsTransaction.query()
      .where({
        customerId: testCustomerId,
        source: RewardsSourceEnum.IOB,
        purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
      })
      .first();
    assert.isNotNull(txn);
    assert.equal(txn!.coins, 200);
    assert.equal(txn!.status, RewardsTransactionStatusEnum.COMPLETED);
  });

  test('4. Referral Coins EARN: promotional bucket creation with validity window', async ({ assert }) => {
    const handler = new PromoEarnCreditHandler();
    const startDate = new Date();
    const endDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await handler.process({
      customerId: testCustomerId,
      coins: 50,
      source: 'Referral Bonus',
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      displayMessage: 'Coins earned for referring John',
      meta: { refereeCustomerId: 999111 },
    });

    const promoSummary = await RewardsSummary.query()
      .where({ customerId: testCustomerId, type: 'PROMOTIONAL', source: 'Referral Bonus' })
      .first();
    assert.isNotNull(promoSummary);
    assert.equal(promoSummary!.coins, 50);
    assert.isNotNull(promoSummary!.startDate);
    assert.isNotNull(promoSummary!.endDate);

    const txn = await RewardsTransaction.query()
      .where({
        customerId: testCustomerId,
        purpose: RewardsTransactionPurposeEnum.PROMO_EARNED,
      })
      .first();
    assert.isNotNull(txn);
    assert.equal(txn!.coins, 50);
  });

  test('5. Admin CSV Uploads EARN: campaign promo bucket creation with custom expiry', async ({ assert }) => {
    const handler = new PromoEarnCreditHandler();
    const startDate = new Date();
    const endDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14-day festive campaign

    await handler.process({
      customerId: testCustomerId,
      coins: 100,
      source: 'Diwali Festive Campaign 2026',
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      displayMessage: 'Special Diwali bonus coins',
      meta: { campaignId: 'DIWALI_2026', uploadBatchId: 'CSV_BATCH_42' },
    });

    const promoSummary = await RewardsSummary.query()
      .where({ customerId: testCustomerId, type: 'PROMOTIONAL', source: 'Diwali Festive Campaign 2026' })
      .first();
    assert.isNotNull(promoSummary);
    assert.equal(promoSummary!.coins, 100);

    // Multi-source aggregation check: combined balance calculation
    const balance = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);
    assert.equal(balance.promoCoins, 100);
  });

  test('6. Architectural Separation: EARN works autonomously, but CustomerCardTierCache is required for 2%/5% Voucher Discount Pricing', async ({
    assert,
  }) => {
    // 1. EARN works with ZERO dependency on tier cache (proves decoupling of earn ingestion)
    const iobHandler = new EarnCreditHandler();
    await iobHandler.process({
      customerId: testCustomerId,
      source: RewardsSourceEnum.IOB,
      coins: 500,
      type: RewardsTransactionTypeEnum.CREDIT,
      purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
      earnedDate: todayIso,
      sourceReference: `IOB_WEBHOOK_TIER_TEST_${Date.now()}`,
      earnedRewardsQueueLogId: 1,
    });

    const balanceBeforeTier = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);
    assert.equal(balanceBeforeTier.coins, 500, 'Earn credited 500 coins without tier cache');

    // 2. But without CustomerCardTierCache, user defaults to nonCarded (0% or lowest base discount)
    const tierBeforeCache = await VoucherPricingService.getCardTier(testCustomerId);
    assert.equal(VoucherPricingService.getCustomerPricingTier(tierBeforeCache), 'nonCarded');

    // 3. Migrate/Seed customer card tier data into CustomerCardTierCache (e.g. SBM card with 10k threshold)
    await CustomerCardTierCache.updateOrCreate(
      { customerId: testCustomerId },
      {
        novioCode: `NOVIO_${testCustomerId}`,
        cardSummary: {
          sbm: { cardIssued: true, creditCardThreshold: 10000, cardClosed: false },
          dcb: { cardIssued: false },
          yesBank: { isCardIssued: false },
          iob: { isCardIssued: false },
        },
      }
    );

    // 4. Now with CustomerCardTierCache present, user immediately unlocks the high tier (10K / 5% discount)!
    const tierAfterCache = await VoucherPricingService.getCardTier(testCustomerId);
    assert.equal(VoucherPricingService.getCustomerPricingTier(tierAfterCache), '10K');
  });
});
