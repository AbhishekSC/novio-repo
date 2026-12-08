import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import IobRazorpayPayment from 'App/Models/IobRazorpayPayment';
import IobRazorpayRefund from 'App/Models/IobRazorpayRefund';
import { RazorpayOrderRefundStatusEnum, RazorpayRefundStatusEnum } from 'Contracts/enums/Razorpay';
import RazorpayService from 'App/Libraries/RazorPay/index';

export default class IobRetryFailedRefund extends BaseCommand {
  public static commandName = 'iob:retry-failed-refund';

  public static description =
    'Retry failed refunds for IOB leads where FD payment was made more than 5 days ago, and refund failed previously';

  private static MAX_RETRY_COUNT = 10;

  @flags.number({ description: 'Batch size for processing leads' })
  public batchSize: number;

  @flags.number({ description: 'Process specific IobCustomerDetail by ID', alias: 'id' })
  public iobCustomerDetailId: number;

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
      .where('refundStatus', RazorpayOrderRefundStatusEnum.FAILED)
      .if(this.iobCustomerDetailId, (query) => {
        query.where('iobCustomerDetailId', this.iobCustomerDetailId);
      });

    for (const order of orders) {
      try {
        const payment = await IobRazorpayPayment.query()
          .where('iobRazorpayOrderId', order.id)
          .andWhere('status', 'CAPTURED')
          .orderBy('id', 'desc')
          .first();

        if (!payment) {
          this.logger.warning(`No captured payment found for order ${order.orderId}`);
          continue;
        }

        const refund = await IobRazorpayRefund.findOneBy({
          iobRazorpayPaymentId: payment.id,
        });

        if (!refund) {
          this.logger.warning(`No refund record found for payment ${payment.paymentId} of order ${order.orderId}`);
          continue;
        }

        if (refund.retryCount >= IobRetryFailedRefund.MAX_RETRY_COUNT) {
          this.logger.warning(
            `Max retry limit (${IobRetryFailedRefund.MAX_RETRY_COUNT}) reached for refund on payment ${payment.paymentId} of order ${order.orderId}`,
          );
          continue;
        }

        if (refund.status === RazorpayRefundStatusEnum.FAILED) {
          refund.retryCount += 1;
          await refund.save();

          await RazorpayService.createRefund({
            source: order.source,
            paymentId: payment.paymentId,
            customerId: order.customerId,
            iobRazorpayOrderId: order.id,
            iobRazorpayPaymentId: payment.id,
            iobCustomerDetailId: order.iobCustomerDetailId,
            reason: 'retry refund cron',
          });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Error processing refund for order ${order.orderId}: ${message}`);
      }
    }

    this.logger.info(`PROCESS COMPLETED!!!`);
  }
}
