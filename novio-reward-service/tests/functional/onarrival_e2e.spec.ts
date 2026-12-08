import { test } from '@japa/runner';
import { DateTime } from 'luxon';
import BookingTransaction from '#models/booking_transaction';
import BookingTransactionTimeline from '#models/booking_transaction_timeline';
import OnArrivalWebhookLog from '#models/on_arrival_webhook_log';
import RewardsTransaction from '#models/rewards_transaction';
import RewardsSummary from '#models/rewards_summary';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';
import RewardsTransactionService from '#services/rewards_transaction_service';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';
import RewardsReadService from '#services/rewards_read_service';
import BookingPaymentCallbackService from '#services/booking_payment_callback_service';
import OnArrivalWebhookService from '#services/onarrival_webhook_service';
import {
  BookingTransactionStatusEnum,
  BookingStatusEnum,
  CoinsEarnedStatusEnum,
  BookingTimelineEventTypeEnum,
} from '#contracts/enums/on_arrival';
import {
  OnArrivalWebhookEventTypeEnum,
  OnArrivalWebhookProcessingStatusEnum,
} from '#models/on_arrival_webhook_log';
import {
  RewardsSourceEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from '#contracts/enums/rewards';

test.group('OnArrival End-to-End Verification', (group) => {
  const testCustomerId = 777777;
  const uniqueTs = Date.now();

  group.teardown(async () => {
    await BookingTransactionTimeline.query().where('customerId', testCustomerId).delete();
    await OnArrivalWebhookLog.query().where('customerId', testCustomerId).delete();
    const bookings = await BookingTransaction.query().where('customerId', testCustomerId);
    const bookingIds = bookings.map((b) => b.id);
    if (bookingIds.length) {
      await BookingTransactionTimeline.query().whereIn('bookingTransactionId', bookingIds).delete();
    }
    await BookingTransaction.query().where('customerId', testCustomerId).delete();
    const txns = await RewardsTransaction.query().where('customerId', testCustomerId);
    const txnIds = txns.map((t) => t.id);
    if (txnIds.length) {
      await RewardsTransactionBreakup.query().whereIn('rewardsTransactionId', txnIds).delete();
      await RewardsTransaction.query().whereIn('id', txnIds).delete();
    }
    await RewardsSummary.query().where('customerId', testCustomerId).delete();
  });

  test('1. BOOKING CREATION: Direct BookingTransaction creation in PAYMENT_SUCCESS state', async ({ assert }) => {
    const booking = await BookingTransaction.create({
      customerId: testCustomerId,
      onArrivalOrderId: `OA-ORDER-${uniqueTs}`,
      onArrivalTransactionId: `OA-TXN-${uniqueTs}`,
      utr: `OA-UTR-${uniqueTs}`,
      baseAmount: 5000,
      finalAmount: 5000,
      effectiveAmount: 5000,
      convenienceFee: 0,
      discountAmount: 0,
      baseFare: 4500,
      taxAmount: 500,
      coinsRedeemed: 0,
      coinsRefunded: 0,
      amountRefunded: 0,
      coinsRedeemedValue: 0,
      coinsEarned: 100,
      coinsEarnedStatus: CoinsEarnedStatusEnum.PENDING,
      transactionStatus: BookingTransactionStatusEnum.PAYMENT_SUCCESS,
      bookingStatus: BookingStatusEnum.PAYMENT_SUCCESS,
      flightDetails: {},
      meta: {
        onArrivalOrderId: `OA-ORDER-${uniqueTs}`,
        selectedCampaigns: {
          earnCampaign: { percentagePerBooking: 2, earnedCoins: 100 },
        },
      },
    });

    assert.isNotNull(booking.id);
    assert.equal(booking.transactionStatus, BookingTransactionStatusEnum.PAYMENT_SUCCESS);
    assert.equal(booking.bookingStatus, BookingStatusEnum.PAYMENT_SUCCESS);
    assert.equal(booking.coinsEarnedStatus, CoinsEarnedStatusEnum.PENDING);
    assert.equal(booking.coinsEarned, 100);
  });

  test('2. BOOKING CONFIRMATION: handleBookingConfirmation transitions PAYMENT_SUCCESS -> CONFIRMED', async ({
    assert,
  }) => {
    const booking = await BookingTransaction.query()
      .where('customerId', testCustomerId)
      .where('onArrivalOrderId', `OA-ORDER-${uniqueTs}`)
      .firstOrFail();

    const bookingRef = `OA-BOOK-${uniqueTs}`;
    await BookingPaymentCallbackService.handleBookingConfirmation(booking.id, bookingRef);

    await booking.refresh();
    assert.equal(booking.transactionStatus, BookingTransactionStatusEnum.SUCCESS);
    assert.equal(booking.bookingStatus, BookingStatusEnum.CONFIRMED);
    assert.equal(booking.bookingReference, bookingRef);
    assert.include(booking.getMeta(), { onArrivalBookingReference: bookingRef });

    const timeline = await BookingTransactionTimeline.query()
      .where('bookingTransactionId', booking.id)
      .where('eventType', BookingTimelineEventTypeEnum.BOOKING_CONFIRMED)
      .first();
    assert.isNotNull(timeline);
  });

  test('3. WEBHOOK PROCESSING: FLIGHT_BOOKING_SUCCESS webhook finds booking by UTR and confirms it', async ({
    assert,
  }) => {
    const booking2OrderId = `OA-ORDER-WH-${uniqueTs}`;
    const booking2Utr = `OA-UTR-WH-${uniqueTs}`;

    const booking2 = await BookingTransaction.create({
      customerId: testCustomerId,
      onArrivalOrderId: booking2OrderId,
      utr: booking2Utr,
      baseAmount: 8000,
      finalAmount: 8000,
      effectiveAmount: 8000,
      convenienceFee: 0,
      discountAmount: 0,
      baseFare: 7000,
      taxAmount: 1000,
      coinsRedeemed: 0,
      coinsRefunded: 0,
      amountRefunded: 0,
      coinsRedeemedValue: 0,
      coinsEarned: 160,
      coinsEarnedStatus: CoinsEarnedStatusEnum.PENDING,
      transactionStatus: BookingTransactionStatusEnum.PAYMENT_SUCCESS,
      bookingStatus: BookingStatusEnum.PAYMENT_SUCCESS,
      flightDetails: {},
      meta: {
        onArrivalOrderId: booking2OrderId,
        selectedCampaigns: {
          earnCampaign: { percentagePerBooking: 2, earnedCoins: 160 },
        },
      },
    });

    const yesterdayIso = DateTime.now().minus({ days: 1 }).toISO()!;
    const webhookLog = await OnArrivalWebhookLog.create({
      customerId: testCustomerId,
      eventType: OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_SUCCESS,
      payload: {
        flightData: {
          id: booking2OrderId,
          bookingId: `BOOK-WH-${uniqueTs}`,
          tripEndDate: yesterdayIso,
          orderAmount: {
            paymentSummary: { transactionId: booking2Utr },
          },
        },
      },
      processed: false,
      retryCount: 0,
      error: false,
      processingStatus: OnArrivalWebhookProcessingStatusEnum.RECEIVED,
    });

    await OnArrivalWebhookService.processWithRetry(webhookLog.id);

    await booking2.refresh();
    assert.equal(booking2.transactionStatus, BookingTransactionStatusEnum.SUCCESS);
    assert.equal(booking2.bookingStatus, BookingStatusEnum.CONFIRMED);
    assert.isNotNull(booking2.fulfillmentDate);

    await webhookLog.refresh();
    assert.equal(webhookLog.bookingTransactionId, booking2.id);
  });

  test('4. COIN EARN FOR BOOKING: Seed coins so the customer has a balance for burn tests', async ({ assert }) => {
    await RewardsTransactionService.creditRewardsTransaction({
      customerId: testCustomerId,
      source: RewardsSourceEnum.UPI,
      coins: 200,
      type: RewardsTransactionTypeEnum.CREDIT,
      purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
    });

    const balance = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);
    assert.isAtLeast(balance.coins, 200);
  });

  test('5. COIN BURN FOR BOOKING: HOLD coins simulating flight purchase with coin redemption', async ({ assert }) => {
    const balance = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);
    const beforeCoins = balance.coins + balance.promoCoins;

    const { rewardsTransactionId } =
      await RewardsBurnTransactionService.initiateRewardPurchaseTransaction({
        customerId: testCustomerId,
        coins: 50,
        orderId: `OA-BURN-ORDER-${uniqueTs}`,
        purpose: RewardsTransactionPurposeEnum.FLIGHT_BOOKING,
      });

    const burnTxn = await RewardsTransaction.findOrFail(rewardsTransactionId);
    assert.equal(burnTxn.status, RewardsTransactionStatusEnum.IN_PROGRESS);
    assert.equal(burnTxn.purpose, RewardsTransactionPurposeEnum.FLIGHT_BOOKING);
    assert.equal(burnTxn.coins, 50);

    const afterBalance = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);
    assert.equal(afterBalance.coins + afterBalance.promoCoins, beforeCoins - 50);

    // Complete the burn (simulating booking confirmation completing the hold)
    await RewardsBurnTransactionService.completeRewardPurchaseTransaction(rewardsTransactionId);
    await burnTxn.refresh();
    assert.equal(burnTxn.status, RewardsTransactionStatusEnum.COMPLETED);
  });

  test('6. FULFILLMENT COINS: Cron credits earned coins after trip completion', async ({ assert }) => {
    // The booking from test 3 has fulfillmentDate = yesterday and coinsEarned = 160
    const booking = await BookingTransaction.query()
      .where('customerId', testCustomerId)
      .where('onArrivalOrderId', `OA-ORDER-WH-${uniqueTs}`)
      .firstOrFail();

    assert.equal(booking.coinsEarnedStatus, CoinsEarnedStatusEnum.PENDING);
    assert.equal(booking.bookingStatus, BookingStatusEnum.CONFIRMED);
    assert.equal(booking.coinsEarned, 160);

    const balanceBefore = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);

    // Simulate what the fulfillment cron does (process_booking_fulfillment_coins.ts)
    const { default: db } = await import('@adonisjs/lucid/services/db');
    const trx = await db.transaction();
    try {
      const locked = await BookingTransaction.query({ client: trx })
        .where('id', booking.id)
        .forUpdate()
        .first();

      if (!locked || locked.coinsEarnedStatus !== CoinsEarnedStatusEnum.PENDING) {
        await trx.commit();
        assert.fail('Booking should be PENDING for fulfillment');
        return;
      }

      await RewardsTransactionService.creditRewardsTransaction(
        {
          customerId: locked.customerId,
          source: RewardsSourceEnum.FLIGHTS,
          coins: locked.coinsEarned,
          type: RewardsTransactionTypeEnum.CREDIT,
          purpose: RewardsTransactionPurposeEnum.FLIGHT_EARNED,
          earnedDate: new Date(),
        },
        trx,
      );

      locked.coinsEarnedStatus = CoinsEarnedStatusEnum.CREDITED;
      locked.coinsCreditedAt = DateTime.now();
      locked.useTransaction(trx);
      await locked.save();
      await trx.commit();
    } catch (error) {
      await trx.rollback();
      throw error;
    }

    await booking.refresh();
    assert.equal(booking.coinsEarnedStatus, CoinsEarnedStatusEnum.CREDITED);
    assert.isNotNull(booking.coinsCreditedAt);

    const balanceAfter = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);
    assert.equal(balanceAfter.coins - balanceBefore.coins, 160);

    // Verify a CREDIT transaction was created with FLIGHT_EARNED purpose
    const earnTxn = await RewardsTransaction.query()
      .where('customerId', testCustomerId)
      .where('purpose', RewardsTransactionPurposeEnum.FLIGHT_EARNED)
      .first();
    assert.isNotNull(earnTxn);
    assert.equal(earnTxn!.coins, 160);
    assert.equal(earnTxn!.type, RewardsTransactionTypeEnum.CREDIT);
    assert.equal(earnTxn!.status, RewardsTransactionStatusEnum.COMPLETED);
  });

  test('7. BOOKING CANCELLATION: handleBookingCancellation transitions CONFIRMED -> CANCELLED and marks coinback INELIGIBLE', async ({
    assert,
  }) => {
    // Create a fresh booking for cancellation test
    const cancelBooking = await BookingTransaction.create({
      customerId: testCustomerId,
      onArrivalOrderId: `OA-ORDER-CANCEL-${uniqueTs}`,
      utr: `OA-UTR-CANCEL-${uniqueTs}`,
      baseAmount: 3000,
      finalAmount: 3000,
      effectiveAmount: 3000,
      convenienceFee: 0,
      discountAmount: 0,
      baseFare: 2700,
      taxAmount: 300,
      coinsRedeemed: 0,
      coinsRefunded: 0,
      amountRefunded: 0,
      coinsRedeemedValue: 0,
      coinsEarned: 60,
      coinsEarnedStatus: CoinsEarnedStatusEnum.PENDING,
      transactionStatus: BookingTransactionStatusEnum.PAYMENT_SUCCESS,
      bookingStatus: BookingStatusEnum.PAYMENT_SUCCESS,
      flightDetails: {},
      meta: {
        selectedCampaigns: { earnCampaign: { percentagePerBooking: 2, earnedCoins: 60 } },
      },
    });

    // First confirm it
    await BookingPaymentCallbackService.handleBookingConfirmation(cancelBooking.id, `REF-CANCEL-${uniqueTs}`);
    await cancelBooking.refresh();
    assert.equal(cancelBooking.bookingStatus, BookingStatusEnum.CONFIRMED);

    // Now cancel
    await BookingPaymentCallbackService.handleBookingCancellation(cancelBooking.id, 'Customer requested cancellation');
    await cancelBooking.refresh();

    assert.equal(cancelBooking.bookingStatus, BookingStatusEnum.CANCELLED);
    assert.equal(cancelBooking.coinsEarnedStatus, CoinsEarnedStatusEnum.INELIGIBLE);
    assert.include(cancelBooking.getMeta(), { cancellationReason: 'Customer requested cancellation' });

    const cancelTimeline = await BookingTransactionTimeline.query()
      .where('bookingTransactionId', cancelBooking.id)
      .where('eventType', BookingTimelineEventTypeEnum.BOOKING_CANCELLED)
      .first();
    assert.isNotNull(cancelTimeline);
  });

  test('8. WEBHOOK CANCELLATION: FLIGHT_BOOKING_CANCELLED webhook cancels confirmed booking', async ({ assert }) => {
    // Create + confirm another booking
    const cancelWh = await BookingTransaction.create({
      customerId: testCustomerId,
      onArrivalOrderId: `OA-ORDER-WHCANCEL-${uniqueTs}`,
      utr: `OA-UTR-WHCANCEL-${uniqueTs}`,
      baseAmount: 4000,
      finalAmount: 4000,
      effectiveAmount: 4000,
      convenienceFee: 0,
      discountAmount: 0,
      baseFare: 3600,
      taxAmount: 400,
      coinsRedeemed: 0,
      coinsRefunded: 0,
      amountRefunded: 0,
      coinsRedeemedValue: 0,
      coinsEarned: 80,
      coinsEarnedStatus: CoinsEarnedStatusEnum.PENDING,
      transactionStatus: BookingTransactionStatusEnum.PAYMENT_SUCCESS,
      bookingStatus: BookingStatusEnum.PAYMENT_SUCCESS,
      flightDetails: {},
      meta: {
        selectedCampaigns: { earnCampaign: { percentagePerBooking: 2, earnedCoins: 80 } },
      },
    });

    await BookingPaymentCallbackService.handleBookingConfirmation(cancelWh.id, `REF-WHCANCEL-${uniqueTs}`);

    // Simulate cancellation webhook
    const cancelWebhookLog = await OnArrivalWebhookLog.create({
      customerId: testCustomerId,
      eventType: OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_CANCELLED,
      payload: {
        flightData: {
          id: `OA-ORDER-WHCANCEL-${uniqueTs}`,
          orderAmount: {
            paymentSummary: { transactionId: `OA-UTR-WHCANCEL-${uniqueTs}` },
          },
        },
      },
      processed: false,
      retryCount: 0,
      error: false,
      processingStatus: OnArrivalWebhookProcessingStatusEnum.RECEIVED,
    });

    await OnArrivalWebhookService.processWithRetry(cancelWebhookLog.id);

    await cancelWh.refresh();
    assert.equal(cancelWh.bookingStatus, BookingStatusEnum.CANCELLED);
    assert.equal(cancelWh.coinsEarnedStatus, CoinsEarnedStatusEnum.INELIGIBLE);
  });

  test('9. COIN BURN + BOOKING CANCEL: Held coins released when booking is cancelled before completion', async ({
    assert,
  }) => {
    // Create a booking with coin redemption (HOLD coins first)
    const { rewardsTransactionId } =
      await RewardsBurnTransactionService.initiateRewardPurchaseTransaction({
        customerId: testCustomerId,
        coins: 30,
        orderId: `OA-BURN-CANCEL-${uniqueTs}`,
        purpose: RewardsTransactionPurposeEnum.FLIGHT_BOOKING,
      });

    const balanceDuringHold = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);

    // Cancel the burn (release the hold)
    await RewardsBurnTransactionService.cancelRewardTransaction(rewardsTransactionId);

    const burnTxn = await RewardsTransaction.findOrFail(rewardsTransactionId);
    assert.equal(burnTxn.status, RewardsTransactionStatusEnum.FAILED);

    const balanceAfterCancel = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);
    assert.equal(
      balanceAfterCancel.coins + balanceAfterCancel.promoCoins,
      balanceDuringHold.coins + balanceDuringHold.promoCoins + 30,
    );
  });

  test('10. IDEMPOTENCY: Duplicate booking confirmation is rejected', async ({ assert }) => {
    const booking = await BookingTransaction.query()
      .where('customerId', testCustomerId)
      .where('onArrivalOrderId', `OA-ORDER-${uniqueTs}`)
      .firstOrFail();

    // This booking was already confirmed in test 2 — second attempt should throw
    try {
      await BookingPaymentCallbackService.handleBookingConfirmation(booking.id, 'DUPLICATE-REF');
      assert.fail('Should have thrown for already-confirmed booking');
    } catch (error: any) {
      assert.include(error.message, 'Payment must be successful before booking confirmation');
    }
  });

  test('11. FULFILLMENT GUARD: Cancelled booking is marked INELIGIBLE by cron, never gets coins', async ({
    assert,
  }) => {
    // The cancelled booking from test 7 should already be INELIGIBLE
    const cancelledBooking = await BookingTransaction.query()
      .where('customerId', testCustomerId)
      .where('onArrivalOrderId', `OA-ORDER-CANCEL-${uniqueTs}`)
      .firstOrFail();

    assert.equal(cancelledBooking.coinsEarnedStatus, CoinsEarnedStatusEnum.INELIGIBLE);

    // Even if fulfillmentDate were in the past, the cron's WHERE clause
    // filters by coinsEarnedStatus = PENDING, so this booking would never
    // be picked up. Verify no FLIGHT_EARNED credit exists for this booking.
    const flightEarnTxns = await RewardsTransaction.query()
      .where('customerId', testCustomerId)
      .where('purpose', RewardsTransactionPurposeEnum.FLIGHT_EARNED);
    // Only the one from test 6 should exist (160 coins)
    assert.equal(flightEarnTxns.length, 1);
    assert.equal(flightEarnTxns[0].coins, 160);
  });

  test('12. BALANCE INTEGRITY: Final customer balance reflects all earn, burn, and cancel operations', async ({
    assert,
  }) => {
    const balance = await RewardsReadService.getCustomerRewardsBalance(testCustomerId);

    // Expected: 200 (UPI earn, test 4) - 50 (burn completed, test 5) + 160 (flight earned, test 6) = 310
    // The 30 coins from test 9 were held then cancelled (returned), net 0
    assert.equal(balance.coins + balance.promoCoins, 310);
  });
});
