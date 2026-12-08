import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import { DateTime } from 'luxon';
import RewardsReadService from '#services/rewards_read_service';
import BookingTransaction from '#models/booking_transaction';
import NoDataFoundException from '#exceptions/no_data_found_exception';
import {
  CoinsEarnedStatusEnum,
  BookingTimelineEventTypeEnum,
  BookingTimelineEventSourceEnum,
} from '#contracts/enums/on_arrival';
import BookingTimelineService from '#services/booking_timeline_service';
import RewardsTransaction from '#models/rewards_transaction';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';
import RewardsSummary from '#models/rewards_summary';
import CustomerReward from '#models/customer_reward';
import { RewardsTransactionPurposeEnum, RewardsTransactionStatusEnum } from '#contracts/enums/rewards';

// Internal-only read API (same x-api-key auth as the BURN API). customer-api
// calls these for its wallet/balance screens and adds its own remaining
// OnArrival-only local data on top — this service only ever answers for the
// scope it actually owns.
export default class RewardsReadController {
  public async balance({ params, response }: HttpContext): Promise<void> {
    const customerId = await vine.compile(vine.number()).validate(Number(params.customerId));
    const result = await RewardsReadService.getCustomerRewardsBalance(customerId);
    response.status(200).send(result);
  }

  public async monthlyEarned({ params, request, response }: HttpContext): Promise<void> {
    const customerId = await vine.compile(vine.number()).validate(Number(params.customerId));
    const month = await vine
      .compile(vine.enum(['current', 'previous'] as const))
      .validate(request.qs().month ?? 'current');
    const result = await RewardsReadService.getMonthEarnedCoins(customerId, month);
    response.status(200).send(result);
  }

  public async currentMonthCoinSpent({ params, response }: HttpContext): Promise<void> {
    const customerId = await vine.compile(vine.number()).validate(Number(params.customerId));
    const total = await RewardsReadService.getCurrentMonthCoinSpent(customerId);
    response.status(200).send({ total });
  }

  // Full admin "Rewards Coins" screen response (totalCoins/coins/promoCoins/
  // coinsUsed/coinsExpired) — combines this service's own balance and
  // coinsUsed/coinsExpired primitives, so novio-api's delegate no longer
  // needs to assemble anything itself.
  public async coinsUsedAndExpired({ params, response }: HttpContext): Promise<void> {
    const customerId = await vine.compile(vine.number()).validate(Number(params.customerId));
    const result = await RewardsReadService.getRewardsCoinsSummary(customerId);
    response.status(200).send(result);
  }

  // Batch read for customer-api's getRewardsTransactionHistory hydration
  // helpers — these overlay the authoritative booking amount/refund totals
  // onto a page of (up to ~20-50) transaction-history rows in one shot,
  // rather than N+1 calls to byId. Only the 3 fields those helpers actually
  // read, not the full serializeBookingTransaction() shape.
  public async batchByIds({ request, response }: HttpContext): Promise<void> {
    const idsParam = request.qs().ids;
    const ids = await vine
      .compile(vine.array(vine.number()))
      .validate(
        String(idsParam ?? '')
          .split(',')
          .filter(Boolean)
          .map(Number),
      );

    if (ids.length === 0) {
      response.status(200).send([]);
      return;
    }

    const bookingTransactions = await BookingTransaction.query().whereIn('id', ids);
    response.status(200).send(
      bookingTransactions.map((bookingTransaction) => ({
        id: bookingTransaction.id,
        finalAmount: bookingTransaction.finalAmount,
        amountRefunded: bookingTransaction.amountRefunded,
        meta: bookingTransaction.meta,
        bookingReference: bookingTransaction.bookingReference,
        onArrivalOrderId: bookingTransaction.onArrivalOrderId,
        bookingStatus: bookingTransaction.bookingStatus,
      })),
    );
  }

  // Bridge for customer-api's onarrival:reconcile-coin-transitions cron —
  // the retry CALLS (RewardServiceBurnClient.convertHoldToSpent/complete/
  // cancel) stay customer-api-side and unchanged (they already hit this
  // service's burn API directly by rewardsTransactionId), only the
  // DISCOVERY query needed to move here since BookingTransaction does.
  public async reconciliation({ request, response }: HttpContext): Promise<void> {
    const { status, sinceISO } = await vine
      .compile(vine.object({ status: vine.string(), sinceISO: vine.string() }))
      .validate(request.qs());

    const bookingTransactions = await BookingTransaction.query()
      .where('transactionStatus', status)
      .andWhere('updatedAt', '>=', sinceISO)
      .whereNotNull('rewardsTransactionId');

    response.status(200).send(
      bookingTransactions.map((bookingTransaction) => ({
        id: bookingTransaction.id,
        rewardsTransactionId: bookingTransaction.rewardsTransactionId,
      })),
    );
  }

  // Bridge for customer-api's remaining OnArrival/Payment-gateway code that
  // still needs BookingTransaction fields by the PaymentTransaction id it
  // already has in hand — replaces several local BookingTransaction.query()
  // reads in customer-api that silently found nothing for any booking
  // created after this table moved here. Full shape (not just the few
  // fields the first caller needed) — getRewardsTransactionStatus and
  // getPurchasedBookingDetails both need most of the row, including the
  // "resolved" convenience fields (fallback to meta when the column itself
  // is empty) those two methods used to get from the model's own getters.
  public async byTransactionId({ params, response }: HttpContext): Promise<void> {
    const transactionId = await vine.compile(vine.number()).validate(Number(params.transactionId));
    const bookingTransaction = await BookingTransaction.query()
      .where('transactionId', transactionId)
      .preload('paymentTransaction')
      .first();
    if (!bookingTransaction) {
      throw new NoDataFoundException('Booking transaction not found');
    }
    response.status(200).send(this.serializeBookingTransaction(bookingTransaction));
  }

  // Same shape, looked up by reward-service's own id instead — for callers
  // that already hold the booking id directly (e.g. "My Bookings" detail
  // screens), rather than a PaymentTransaction id.
  public async byId({ params, response }: HttpContext): Promise<void> {
    const id = await vine.compile(vine.number()).validate(Number(params.id));
    const bookingTransaction = await BookingTransaction.query()
      .where('id', id)
      .preload('paymentTransaction')
      .first();
    if (!bookingTransaction) {
      throw new NoDataFoundException('Booking transaction not found');
    }
    response.status(200).send(this.serializeBookingTransaction(bookingTransaction));
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private serializeBookingTransaction(bookingTransaction: BookingTransaction): Record<string, any> {
    return {
      id: bookingTransaction.id,
      customerId: bookingTransaction.customerId,
      rewardsTransactionId: bookingTransaction.rewardsTransactionId,
      onArrivalOrderId: bookingTransaction.onArrivalOrderId,
      onArrivalTransactionId: bookingTransaction.getResolvedOnArrivalTransactionId(),
      utr: bookingTransaction.getResolvedUtr(),
      rrn: bookingTransaction.getPaymentGatewayRRN(),
      bookingReference: bookingTransaction.bookingReference,
      bookingStatus: bookingTransaction.bookingStatus,
      transactionStatus: bookingTransaction.transactionStatus,
      baseAmount: bookingTransaction.baseAmount,
      convenienceFee: bookingTransaction.convenienceFee,
      discountAmount: bookingTransaction.discountAmount,
      baseFare: bookingTransaction.baseFare,
      taxAmount: bookingTransaction.taxAmount,
      coinsRedeemed: bookingTransaction.coinsRedeemed,
      coinsRedeemedValue: bookingTransaction.coinsRedeemedValue,
      finalAmount: bookingTransaction.finalAmount,
      effectiveAmount: bookingTransaction.effectiveAmount,
      dateOfTravel: bookingTransaction.getResolvedDateOfTravel(),
      flightDetails: bookingTransaction.flightDetails,
      meta: bookingTransaction.meta,
    };
  }

  // Bridge for ScreenViewService's first-time-user check — reward-service
  // already has the identical countCompletedBookings aggregate locally; the
  // caller's own Redis caching wrapper stays untouched, only the cache-miss
  // path changes.
  public async completedBookingCount({ params, request, response }: HttpContext): Promise<void> {
    const customerId = await vine.compile(vine.number()).validate(Number(params.customerId));
    const excludeBookingTransactionId = request.qs().excludeBookingTransactionId
      ? await vine.compile(vine.number()).validate(Number(request.qs().excludeBookingTransactionId))
      : undefined;
    const count = await BookingTransaction.countCompletedBookings(customerId, excludeBookingTransactionId);
    response.status(200).send({ count });
  }

  // Bridge for EarnAckConsumerHandler's flight-coin-earn finalization — a
  // write, so a read-only bridge can't cover it. Faithful port of
  // customer-api's EarnAckConsumerHandler.finalizeFlightCoinsEarned, now
  // that the row and its coin-earn status live here.
  public async finalizeCoinsEarned({ params, request, response }: HttpContext): Promise<void> {
    const id = await vine.compile(vine.number()).validate(Number(params.id));
    const { success } = await vine.compile(vine.object({ success: vine.boolean() })).validate(request.body());

    const bookingTransaction = await BookingTransaction.find(id);
    if (!bookingTransaction) {
      response.status(200).send({ handled: false });
      return;
    }

    // Idempotency against a duplicate success ack (at-least-once delivery) —
    // only act while still genuinely awaiting this outcome.
    if (bookingTransaction.coinsEarnedStatus !== CoinsEarnedStatusEnum.AWAITING_REWARD_SERVICE_ACK) {
      response.status(200).send({ handled: false });
      return;
    }

    if (!success) {
      bookingTransaction.coinsEarnedStatus = CoinsEarnedStatusEnum.PENDING;
      await bookingTransaction.save();
      response.status(200).send({ handled: true });
      return;
    }

    bookingTransaction.coinsEarnedStatus = CoinsEarnedStatusEnum.CREDITED;
    bookingTransaction.coinsCreditedAt = DateTime.now();
    await bookingTransaction.save();

    await BookingTimelineService.recordEvent({
      bookingTransactionId: bookingTransaction.id,
      customerId: bookingTransaction.customerId,
      eventType: BookingTimelineEventTypeEnum.COINS_CREDITED,
      status: bookingTransaction.transactionStatus,
      bookingStatus: bookingTransaction.bookingStatus,
      meta: {
        eventSource: BookingTimelineEventSourceEnum.CRON,
        coinsEarnedStatus: CoinsEarnedStatusEnum.CREDITED,
        eventData: {
          coins: {
            earnedCoins: bookingTransaction.coinsEarned,
            creditedAt: bookingTransaction.coinsCreditedAt?.toISO(),
          },
        },
        processedBy: 'SYSTEM',
      },
    });

    response.status(200).send({ handled: true });
  }

  // Bridge for customer-api's commands/SyncCoinBurn.ts discovery query —
  // same filters its old local BookingTransaction query used (coinsRedeemed>0,
  // CONFIRMED+SUCCESS, not yet SBM-synced), scoped by the same optional
  // customerId/bookingTransactionId/date-range flags.
  public async getBookingsPendingSbmSync({ request, response }: HttpContext): Promise<void> {
    const { customerId, bookingTransactionId, from, to } = await vine
      .compile(
        vine.object({
          customerId: vine.number().optional(),
          bookingTransactionId: vine.number().optional(),
          from: vine.string().optional(),
          to: vine.string().optional(),
        }),
      )
      .validate(request.qs());

    const query = BookingTransaction.query()
      .where('transactionStatus', 'SUCCESS')
      .andWhere('isSbmCoinUsageSynced', false)
      .andWhere('bookingStatus', 'CONFIRMED')
      .andWhere('coinsRedeemed', '>', 0)
      .orderBy('id');

    if (customerId) {
      query.andWhere('customerId', customerId);
    }
    if (bookingTransactionId) {
      query.andWhere('id', bookingTransactionId);
    }
    if (from && to) {
      query.andWhere('createdAt', '>=', from).andWhere('createdAt', '<=', to);
    }

    const bookingTransactions = await query;
    response.status(200).send(
      bookingTransactions.map((bookingTransaction) => ({
        id: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        rewardsTransactionId: bookingTransaction.rewardsTransactionId,
      })),
    );
  }

  // Bridge for customer-api's EarnedRewardsService.updateCoinRedemption (its
  // only live caller is commands/SyncCoinBurn.ts) — RewardsTransaction,
  // RewardsTransactionBreakup, RewardsSummary, BookingTransaction and
  // CustomerReward all live here now, so the original's local reads always
  // found nothing for any post-migration rewardsTransactionId. The actual
  // SBM/DCB burn EXECUTION (bank API calls, DCB SFTP row creation) stays
  // customer-api-owned — this only resolves the inputs it needs.
  public async getRewardsRedemptionContext({ params, request, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    const customerId = await vine.compile(vine.number()).validate(Number(request.qs().customerId));

    const rewardsTransaction = await RewardsTransaction.query()
      .where('id', rewardsTransactionId)
      .andWhere('customerId', customerId)
      .andWhere('isDeleted', false)
      .andWhere((query) => {
        query
          .where((subQuery) => {
            subQuery
              .whereNot('purpose', RewardsTransactionPurposeEnum.FLIGHT_BOOKING)
              .andWhere('status', RewardsTransactionStatusEnum.COMPLETED);
          })
          .orWhere((subQuery) => {
            subQuery
              .where('purpose', RewardsTransactionPurposeEnum.FLIGHT_BOOKING)
              .whereIn('status', [
                RewardsTransactionStatusEnum.COMPLETED,
                RewardsTransactionStatusEnum.PAYMENT_SUCCESS,
                RewardsTransactionStatusEnum.FULLY_REFUNDED,
                RewardsTransactionStatusEnum.PARTIALLY_REFUNDED,
              ]);
          });
      })
      .preload('bookingTransaction')
      .first();

    if (!rewardsTransaction) {
      response.status(200).send(null);
      return;
    }

    const bookingTransactionId = rewardsTransaction.bookingTransaction?.id ?? null;
    let isSbmCoinUsageSynced: boolean | null = null;
    if (rewardsTransaction.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING && rewardsTransaction.bookingTransaction) {
      isSbmCoinUsageSynced = rewardsTransaction.bookingTransaction.isSbmCoinUsageSynced;
    }

    const customerReward = await CustomerReward.query()
      .where('rewardTransactionId', rewardsTransaction.id)
      .first();

    const breakups = await RewardsTransactionBreakup.query()
      .where('rewardsTransactionId', rewardsTransaction.id)
      .andWhere('isDeleted', false);

    const breakupsWithSource = await Promise.all(
      breakups.map(async (breakup) => {
        const summary = await RewardsSummary.find(breakup.rewardsSummaryId);
        return { coins: breakup.coins, source: summary?.source ?? null };
      }),
    );

    response.status(200).send({
      id: rewardsTransaction.id,
      purpose: rewardsTransaction.purpose,
      bookingTransactionId,
      createdAt: rewardsTransaction.createdAt.toISO(),
      isSbmCoinUsageSynced,
      customerRewardId: customerReward?.id ?? null,
      breakups: breakupsWithSource,
    });
  }

  // Marks whichever row applies after a successful SBM burn sync — the
  // customer-initiated VOUCHER_PURCHASE row (CustomerReward) or the
  // OnArrival FLIGHT_BOOKING row (BookingTransaction), matching the
  // original's own purpose-based branch.
  public async markSbmCoinUsageSynced({ params, request, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    const { bookingTransactionId } = await vine
      .compile(vine.object({ bookingTransactionId: vine.number().optional() }))
      .validate(request.body());

    if (bookingTransactionId) {
      const bookingTransaction = await BookingTransaction.find(bookingTransactionId);
      if (!bookingTransaction) {
        throw new NoDataFoundException(`Booking transaction not found for ID: ${bookingTransactionId}`);
      }
      bookingTransaction.isSbmCoinUsageSynced = true;
      await bookingTransaction.save();
    } else {
      await CustomerReward.query()
        .where('rewardTransactionId', rewardsTransactionId)
        .update({ isSbmCoinUsageSynced: true });
    }

    response.status(200).send({ success: true });
  }
}
