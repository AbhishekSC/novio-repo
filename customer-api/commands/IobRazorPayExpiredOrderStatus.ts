import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import IobQueue from 'App/Queues/IobQueue';
import { RazorpayOrderStatusEnum } from 'Contracts/enums/Razorpay';
import { IobQueueLogStepEnum } from 'Contracts/enums/Iob';
import { DateTime } from 'luxon';

export default class IobRazorPayExpiredOrderStatus extends BaseCommand {
  public static commandName = 'iob:expired-order-status';

  public static description = 'Check expired/failed order status';

  @flags.number({
    description: 'Process a specific IobRazorpayOrder id directly (skips all date/age filters)',
    alias: 'id',
  })
  public iobRazorpayOrderId: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const query = IobRazorpayOrder.query();

    if (this.iobRazorpayOrderId) {
      query
        .where('id', this.iobRazorpayOrderId)
        .whereIn('orderStatus', [RazorpayOrderStatusEnum.EXPIRED, RazorpayOrderStatusEnum.FAILED]);
    } else {
      const yesterdayStart = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      const yesterdayEnd = DateTime.now().minus({ days: 1 }).endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

      query
        .where((builder) => {
          builder
            .where('orderStatus', RazorpayOrderStatusEnum.EXPIRED)
            .whereRaw(`"updated_at" <= NOW() - INTERVAL '1 hour'`);
        })
        .orWhere((builder) => {
          builder
            .where('orderStatus', RazorpayOrderStatusEnum.FAILED)
            .whereBetween('createdAt', [yesterdayStart, yesterdayEnd]);
        });
    }

    const orders = await query;

    this.logger.info(`Total orders to process: ${orders.length}`);

    for (const order of orders) {
      await IobQueue.send({
        customerId: order.customerId,
        iobCustomerDetailId: order.iobCustomerDetailId,
        step: IobQueueLogStepEnum.EXPIRED_ORDER_STATUS,
        params: {
          iobRazorpayOrderId: order.id,
        },
      });
    }

    this.logger.info(`PROCESS COMPLETED!!!`);
  }
}
