import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import PaymentTransactionSyncProducer from 'App/Kafka/Producers/PaymentTransactionSyncProducer';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { DateTime } from 'luxon';

export default class ReconcilePaymentTransactionCache extends BaseCommand {
  public static commandName = 'cache:reconcile-payment-transactions';
  public static description = 'Re-syncs recent payment transactions to the reward-service cache to heal any lost Kafka events';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  // No alias here — 'h' collides with Ace's own built-in --help/-h shorthand,
  // which previously made every invocation (with or without --hours) fail
  // with "Expected '--help' to be a valid boolean".
  @flags.number({ description: 'Number of hours to look back' })
  public hours: number;

  public async run() {
    const lookbackHours = this.hours || 24;
    const sinceTime = DateTime.now().minus({ hours: lookbackHours }).toSQL();

    this.logger.info(`Starting reconciliation for REWARD transactions updated since ${sinceTime}`);

    let totalProcessed = 0;
    let page = 1;
    const limit = 500;

    while (true) {
      const transactions = await PaymentTransaction.query()
        .whereIn('productType', [AirpayTransactionProductTypeEnum.REWARD, AirpayTransactionProductTypeEnum.FLIGHT_BOOKING])
        .where('updatedAt', '>=', sinceTime)
        .orderBy('updatedAt', 'asc')
        .paginate(page, limit);

      if (transactions.length === 0) {
        break;
      }

      for (const txn of transactions) {
        const payload = {
          transactionId: txn.id,
          customerId: txn.customerId,
          orderId: txn.orderId,
          brandName: txn.meta?.voucher?.brandName || null,
          denomination: Number(txn.meta?.voucher?.denomination) || null,
          amount: txn.amount,
          productType: txn.productType,
          transactionStatus: txn.transactionStatus,
          modeOfPayment: txn.modeOfPayment,
          paymentGateway: txn.paymentGateway,
          isRefunded: txn.isRefunded,
          meta: txn.meta,
          transactionDate: txn.createdAt?.toISO() || new Date().toISOString(),
        };

        // We explicitly await the send here to avoid overwhelming Kafka or OOMing the Node process
        // since this is a background reconciliation script, blocking is fine.
        await PaymentTransactionSyncProducer.sendWithRetry(payload).catch(err => {
          this.logger.error(`Failed to reconcile txn ${txn.id}: ${err.message}`);
        });

        totalProcessed++;
      }

      this.logger.info(`Processed page ${page} (${transactions.length} items)`);

      if (!transactions.hasMorePages) {
        break;
      }
      page++;
    }

    this.logger.success(`Reconciliation complete. Total processed: ${totalProcessed}`);
  }
}
