import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import VoucherCatalogService from '#services/voucher_catalog_service';
import VoucherDetailsService from '#services/voucher_details_service';
import VoucherPricingService from '#services/voucher_pricing_service';
import { RewardsCategoryFilterEnum, RewardSortOrderEnum } from '#contracts/enums/vouchers';
import CustomerIdentity from '#helpers/customer_identity';

export default class VoucherCatalogController {
  public async list({ request, response }: HttpContext): Promise<void> {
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
          customerId: vine.number(),
          page: vine.number().optional(),
          limit: vine.number().optional(),
          appVersion: vine.string().optional(),
          categories: vine.array(vine.enum(Object.values(RewardsCategoryFilterEnum))).optional(),
          sort: vine
            .array(
              vine.object({
                key: vine.string(),
                order: vine.enum(Object.values(RewardSortOrderEnum)),
              }),
            )
            .optional(),
        }),
      )
      .validate({
        customerId: Number(qs.customerId),
        page: qs.page ? Number(qs.page) : undefined,
        limit: qs.limit ? Number(qs.limit) : undefined,
        appVersion: qs.appVersion,
        categories: qs.categories ? (Array.isArray(qs.categories) ? qs.categories : [qs.categories]) : undefined,
        sort: rawSort ? (Array.isArray(rawSort) ? rawSort : [rawSort]) : undefined,
      });

    const args = {
      customerId: payload.customerId,
      page: payload.page ?? 1,
      limit: payload.limit ?? 20,
      categories: payload.categories as RewardsCategoryFilterEnum[] | undefined,
      sorts: payload.sort,
    };

    const result = VoucherPricingService.shouldUseVoucherMasterV2(payload.appVersion)
      ? await VoucherCatalogService.listV2(args)
      : await VoucherCatalogService.list(args);

    response.status(200).send(result);
  }

  // Step 3 Migration: Served 100% locally from reward-service
  public async details(ctx: HttpContext): Promise<void> {
    const { request, params, response } = ctx;
    const customerId = await CustomerIdentity.fromRequest(ctx);
    const { voucherId } = await vine
      .compile(vine.object({ voucherId: vine.string() }))
      .validate({ voucherId: params.voucherId });

    const appVersion = (request.qs().appVersion ?? request.header('x-app-version')) as string | undefined;

    const shouldUseVoucherMasterV2 = VoucherPricingService.shouldUseVoucherMasterV2(appVersion);

    const result = shouldUseVoucherMasterV2
      ? await VoucherDetailsService.getDetailsV2(voucherId, customerId, appVersion)
      : await VoucherDetailsService.getDetailsV1(voucherId, customerId, appVersion);

    response.status(200).send(result);
  }
}
