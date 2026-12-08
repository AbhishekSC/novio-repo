import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import RewardsBurnTransactionService, {
  InsufficientCoinsError,
  RefundNotAllowedError,
  InsufficientHoldBalanceError,
} from '#services/rewards_burn_transaction_service';
import UnProcessableException from '#exceptions/un_processable_exception';
import { RewardsTransactionPurposeEnum } from '#contracts/enums/rewards';

// Internal-only HTTP API (auth middleware, x-api-key) for the synchronous
// voucher-purchase BURN flow — customer-api calls this instead of writing
// to a local RewardsTransaction, mirroring the same 4 real methods
// (initiate/complete/cancel/refund) that used to run in-process there.
// `purpose` defaults to VOUCHER_PURCHASE (vouchers were the only caller
// until OnArrival started passing FLIGHT_BOOKING/HOTEL_BOOKING) — the
// service method already supports any purpose, this just exposes it here.
export default class BurnTransactionsController {
  public async initiate({ request, response }: HttpContext): Promise<void> {
    const payload = await vine
      .compile(
        vine.object({
          customerId: vine.number(),
          // A pure-cash (0-coin) purchase is real and expected — the
          // original novio-api validator never required coins to be
          // positive, only a number. min(0) matches that; requiring
          // strictly positive here would reject every non-carded purchase.
          coins: vine.number().min(0),
          voucherId: vine.string().optional(),
          orderId: vine.string().optional(),
          purpose: vine.enum(Object.values(RewardsTransactionPurposeEnum)).optional(),
        }),
      )
      .validate(request.body());

    try {
      const result = await RewardsBurnTransactionService.initiateRewardPurchaseTransaction(payload);
      response.status(201).send(result);
    } catch (error) {
      if (error instanceof InsufficientCoinsError) {
        throw new UnProcessableException(error.message);
      }
      throw error;
    }
  }

  public async complete({ params, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    await RewardsBurnTransactionService.completeRewardPurchaseTransaction(rewardsTransactionId);
    response.status(200).send({ success: true });
  }

  public async status({ params, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    const status = await RewardsBurnTransactionService.getTransactionStatus(rewardsTransactionId);
    response.status(200).send({ status });
  }

  public async hasRewardsSummaryBucket({ params, request, response }: HttpContext): Promise<void> {
    const customerId = await vine.compile(vine.number()).validate(Number(params.customerId));
    const source = await vine.compile(vine.string()).validate(request.qs().source);
    const result = await RewardsBurnTransactionService.hasRewardsSummaryBucket(customerId, source);
    response.status(200).send({ exists: result });
  }

  public async forceFullyRefunded({ params, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    await RewardsBurnTransactionService.forceFullyRefundedStatus(rewardsTransactionId);
    response.status(200).send({ success: true });
  }

  // OnArrival-only — payment success, distinct from booking-confirmation
  // (see convertHoldToSpentTransaction's doc comment).
  public async convertHoldToSpent({ params, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    try {
      await RewardsBurnTransactionService.convertHoldToSpentTransaction(rewardsTransactionId);
      response.status(200).send({ success: true });
    } catch (error) {
      if (error instanceof InsufficientHoldBalanceError) {
        throw new UnProcessableException(error.message);
      }
      throw error;
    }
  }

  public async cancel({ params, request, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    const payload = await vine
      .compile(vine.object({ isReprocess: vine.boolean().optional() }))
      .validate(request.body());
    await RewardsBurnTransactionService.cancelRewardTransaction(rewardsTransactionId, payload.isReprocess ?? false);
    response.status(200).send({ success: true });
  }

  public async refund({ params, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    await RewardsBurnTransactionService.refundRewardPurchaseTransaction(rewardsTransactionId);
    response.status(200).send({ success: true });
  }

  public async markRefundInitiated({ params, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    try {
      await RewardsBurnTransactionService.markRefundInitiated(rewardsTransactionId);
      response.status(200).send({ success: true });
    } catch (error) {
      if (error instanceof RefundNotAllowedError) {
        throw new UnProcessableException(error.message);
      }
      throw error;
    }
  }

  public async markOnArrivalRefundInitiated({ params, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    await RewardsBurnTransactionService.markOnArrivalRefundInitiated(rewardsTransactionId);
    response.status(200).send({ success: true });
  }

  public async updateRefundStatusToSuccess({ params, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    const result = await RewardsBurnTransactionService.updateRewardRefundStatusToSuccess(rewardsTransactionId);
    response.status(200).send({ success: true, ...result });
  }

  public async clawback({ params, request, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    const payload = await vine
      .compile(vine.object({ coins: vine.number().positive(), reason: vine.string() }))
      .validate(request.body());
    await RewardsBurnTransactionService.clawbackCoins(rewardsTransactionId, payload.coins, payload.reason);
    response.status(200).send({ success: true });
  }

  // OnArrival-only — refunds already-SPENT coins (post hold->spent
  // conversion), distinct from refund() above (which reverses a still-HELD
  // voucher purchase). Supports partial/cumulative refunds.
  public async refundSpent({ params, request, response }: HttpContext): Promise<void> {
    const rewardsTransactionId = await vine.compile(vine.number()).validate(Number(params.id));
    const payload = await vine
      .compile(
        vine.object({
          coins: vine.number().positive(),
          totalRefundAmount: vine.number().positive().optional(),
          totalAlreadyRefunded: vine.number().min(0).optional(),
          originalAmount: vine.number().positive().optional(),
          refundReference: vine.string().optional(),
        }),
      )
      .validate(request.body());

    try {
      await RewardsBurnTransactionService.refundSpentCoins(rewardsTransactionId, payload.coins, {
        totalRefundAmount: payload.totalRefundAmount,
        totalAlreadyRefunded: payload.totalAlreadyRefunded,
        originalAmount: payload.originalAmount,
        refundReference: payload.refundReference,
      });
      response.status(200).send({ success: true });
    } catch (error) {
      if (error instanceof InsufficientHoldBalanceError) {
        throw new UnProcessableException(error.message);
      }
      throw error;
    }
  }
}
