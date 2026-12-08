import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import { RazorpayOrderRefundStatusEnum } from 'Contracts/enums/Razorpay';
import { IobQueueLogStepEnum } from 'Contracts/enums/Iob';
import IobQueue from 'App/Queues/IobQueue';

export default class IobCheckRefundStatus extends BaseCommand {
  public static commandName = 'iob:check-refund-status';

  public static description =
    'Check Razorpay refund status for IOB orders whose refund was initiated within the last 7 days and is not yet confirmed processed or failed';

  @flags.array({ description: 'Process specific Customer by ID', alias: 'id' })
  public customerid: number[];

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const orders = await IobRazorpayOrder.query()
      .where('refundStatus', RazorpayOrderRefundStatusEnum.INITIATED)
      .if(this.customerid?.length, (query) => {
        query.whereIn('customerId', this.customerid);
      })
      .whereRaw(`"updated_at" >= NOW() - INTERVAL '7 days'`);

    this.logger.info(`Total orders to check: ${orders.length}`);

    for (const order of orders) {
      try {
        await IobQueue.send({
          customerId: order.customerId,
          iobCustomerDetailId: order.iobCustomerDetailId,
          step: IobQueueLogStepEnum.CHECK_REFUND_STATUS,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Error queuing refund status check for order ${order.orderId}: ${message}`);
      }
    }

    this.logger.info('PROCESS COMPLETED!!!');
  }
}
