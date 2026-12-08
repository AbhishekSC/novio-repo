import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import RewardsListingService from '#services/rewards_listing_service';
import { RewardsCategoryFilterEnum, RewardSortOrderEnum } from '#contracts/enums/vouchers';
import CustomerIdentity from '#helpers/customer_identity';

export default class RewardsListingController {
  public async list(ctx: HttpContext): Promise<void> {
    const { request, response } = ctx;
    const customerId = await CustomerIdentity.fromRequest(ctx);
    const qs = request.qs();
    let rawSort: unknown = qs.sort;
    if (typeof rawSort === 'string') {
      try {
        rawSort = JSON.parse(rawSort);
      } catch {
        rawSort = undefined;
      }
    }

    const payload = await vine
      .compile(
        vine.object({
          page: vine.number().optional(),
          limit: vine.number().optional(),
          appVersion: vine.string().optional(),
          categories: vine.array(vine.enum(Object.values(RewardsCategoryFilterEnum))).optional(),
          sort: vine
            .array(vine.object({ key: vine.string(), order: vine.enum(Object.values(RewardSortOrderEnum)) }))
            .optional(),
        }),
      )
      .validate({
        page: qs.page ? Number(qs.page) : undefined,
        limit: qs.limit ? Number(qs.limit) : undefined,
        appVersion: qs.appVersion,
        categories: qs.categories ? (Array.isArray(qs.categories) ? qs.categories : [qs.categories]) : undefined,
        sort: rawSort ? (Array.isArray(rawSort) ? rawSort : [rawSort]) : undefined,
      });

    const result = await RewardsListingService.getRewardsListing({
      customerId,
      page: payload.page ?? 1,
      limit: payload.limit ?? 20,
      appVersion: payload.appVersion,
      categories: payload.categories as RewardsCategoryFilterEnum[] | undefined,
      sorts: payload.sort,
    });

    response.status(200).send(result);
  }
}
