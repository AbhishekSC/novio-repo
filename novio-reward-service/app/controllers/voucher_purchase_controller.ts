import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import VoucherPurchaseService, { NotEligibleError, VoucherNotFoundError } from '#services/voucher_purchase_service';
import { InsufficientCoinsError } from '#services/rewards_burn_transaction_service';

export default class VoucherPurchaseController {
  public async prepare({ request, response }: HttpContext): Promise<void> {
    const payload = await vine
      .compile(
        vine.object({
          customerId: vine.number(),
          voucherId: vine.string(),
          appVersion: vine.string().optional(),
        }),
      )
      .validate(request.body());

    try {
      const result = await VoucherPurchaseService.prepare(payload);
      response.status(200).send(result);
    } catch (error) {
      if (error instanceof VoucherNotFoundError) {
        response.status(404).send({ message: error.message });
        return;
      }
      if (error instanceof NotEligibleError) {
        response.status(422).send({ message: error.message });
        return;
      }
      throw error;
    }
  }

  // Full orchestration (behind Kong, this replaces customer-api's
  // purchaseRewardsVoucher() for mobile traffic) — prepare() above stays as
  // its own endpoint too, for any caller that only needs the eligibility
  // check without actually initiating payment.
  public async initiate({ request, response }: HttpContext): Promise<void> {
    const payload = await vine
      .compile(
        vine.object({
          customerId: vine.number(),
          voucherId: vine.string(),
          appVersion: vine.string().optional(),
        }),
      )
      .validate(request.body());

    try {
      const result = await VoucherPurchaseService.initiate(payload);
      response.status(200).send(result);
    } catch (error) {
      if (error instanceof VoucherNotFoundError) {
        response.status(404).send({ message: error.message });
        return;
      }
      if (error instanceof NotEligibleError) {
        response.status(422).send({ message: error.message });
        return;
      }
      // prepare()'s own balance check and the hold's actual deduction are two
      // separate moments — a concurrent purchase can drain the balance in
      // between. The old burn/initiate HTTP endpoint already converts this to
      // a 422; initiate() now calls that same logic in-process (no HTTP
      // boundary to do that translation for it anymore), so it needs the same
      // handling here.
      if (error instanceof InsufficientCoinsError) {
        response.status(422).send({ message: error.message });
        return;
      }
      throw error;
    }
  }
}
