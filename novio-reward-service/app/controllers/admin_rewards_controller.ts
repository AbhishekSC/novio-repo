import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import AdminRewardService from '#services/admin_reward_service';
import AdminAudit from '#helpers/admin_audit';

// customerId stays a real path param on every action here — unlike the
// customer-facing controllers, this IS the subject an admin operator is
// looking up, not the caller's own identity. The caller's own identity
// (which admin made this request) comes from X-Admin-Id instead — gateway
// injected once its admin SecurityPolicy exists, set manually by any
// x-api-key-trusted caller until then. Not yet used for anything but
// logging/audit visibility (the actual gap this was built to close —
// reward-service previously had zero idea which admin made a request).
export default class AdminRewardsController {
  public async list(ctx: HttpContext): Promise<void> {
    const { params, request, response } = ctx;
    const qs = request.qs();
    const payload = await vine
      .compile(
        vine.object({
          customerId: vine.number(),
          page: vine.number().optional(),
          limit: vine.number().optional(),
        }),
      )
      .validate({
        customerId: Number(params.customerId),
        page: qs.page ? Number(qs.page) : undefined,
        limit: qs.limit ? Number(qs.limit) : undefined,
      });

    AdminAudit.log(ctx, 'rewards.list', payload.customerId);
    const result = await AdminRewardService.getRewardsList(payload.customerId, payload.page ?? 1, payload.limit ?? 20);
    response.status(200).send(result);
  }

  public async coins(ctx: HttpContext): Promise<void> {
    const { params, response } = ctx;
    const customerId = await vine.compile(vine.number()).validate(Number(params.customerId));
    AdminAudit.log(ctx, 'rewards.coins', customerId);
    const result = await AdminRewardService.getRewardsCoins(customerId);
    response.status(200).send(result);
  }
}
