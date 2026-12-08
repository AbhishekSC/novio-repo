import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import CustomerRewardReportService from '#services/customer_reward_report_service';

export default class CustomerRewardReportController {
  public async index({ request, response }: HttpContext): Promise<void> {
    const qs = request.qs();
    const payload = await vine
      .compile(
        vine.object({
          fromDate: vine.string(),
          toDate: vine.string(),
          customerId: vine.number().optional(),
          transactionId: vine.number().optional(),
          isRewardSuccessReport: vine.boolean().optional(),
          offset: vine.number().optional(),
          limit: vine.number().optional(),
          countOnly: vine.boolean().optional(),
        }),
      )
      .validate({
        fromDate: qs.fromDate,
        toDate: qs.toDate,
        customerId: qs.customerId ? Number(qs.customerId) : undefined,
        transactionId: qs.transactionId ? Number(qs.transactionId) : undefined,
        isRewardSuccessReport: qs.isRewardSuccessReport === 'true',
        offset: qs.offset ? Number(qs.offset) : undefined,
        limit: qs.limit ? Number(qs.limit) : undefined,
        countOnly: qs.countOnly === 'true',
      });

    if (payload.countOnly) {
      const total = await CustomerRewardReportService.countCustomerRewardReportRows(payload);
      response.status(200).send({ total });
      return;
    }

    const rows = await CustomerRewardReportService.fetchCustomerRewardReportRows({
      fromDate: payload.fromDate,
      toDate: payload.toDate,
      customerId: payload.customerId,
      transactionId: payload.transactionId,
      isRewardSuccessReport: payload.isRewardSuccessReport,
      offset: payload.offset ?? 0,
      limit: payload.limit ?? 1000,
    });

    response.status(200).send({ data: rows });
  }
}
