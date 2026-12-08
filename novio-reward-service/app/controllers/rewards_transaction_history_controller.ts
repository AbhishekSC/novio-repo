import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import RewardsTransactionHistoryService from '#services/rewards_transaction_history_service';
import { RewardsTransactionHistoryStatusFilterEnum } from '#contracts/enums/vouchers';
import CustomerIdentity from '#helpers/customer_identity';

export default class RewardsTransactionHistoryController {
  public async index(ctx: HttpContext): Promise<void> {
    const { request, response } = ctx;
    const customerId = await CustomerIdentity.fromRequest(ctx);
    const qs = request.qs();
    const payload = await vine
      .compile(
        vine.object({
          page: vine.number().optional(),
          limit: vine.number().optional(),
          status: vine.enum(Object.values(RewardsTransactionHistoryStatusFilterEnum)).optional(),
        }),
      )
      .validate({
        page: qs.page ? Number(qs.page) : undefined,
        limit: qs.limit ? Number(qs.limit) : undefined,
        status: qs.status,
      });

    const result = await RewardsTransactionHistoryService.getHistory(
      customerId,
      payload.page ?? 1,
      payload.limit ?? 20,
      payload.status as RewardsTransactionHistoryStatusFilterEnum | undefined,
    );

    response.status(200).send(result);
  }
}
