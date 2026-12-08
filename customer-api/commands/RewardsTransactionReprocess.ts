import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { ModelQueryBuilderContract } from '@ioc:Adonis/Lucid/Orm';
import PaymentTransaction, { PaymentTransactionMetaType } from 'App/Models/PaymentTransaction';
import RewardsTransaction from 'App/Models/RewardsTransaction';
import RewardsTransactionReprocessQueue from 'App/Queues/RewardsTransactionReprocessQueue';
import Utils from 'App/Utils/Utils';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { RewardsTransactionStatusEnum } from 'Contracts/enums/Rewards';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

type RewardsTransactionReprocessDateType = {
  id: number;
  order_id: string;
  transaction_status: PaymentTransactionStatusEnum;
  meta: PaymentTransactionMetaType;
  voucher_id: string;
  customer_id: number;
  isPaymentAmountRefunded: boolean;
  isRewardCoinsRefunded: boolean;
  status: RewardsTransactionStatusEnum;
};

export default class RewardsTransactionReprocess extends BaseCommand {
  public static readonly commandName = 'rewards:transaction-reprocess';

  public static readonly description =
    'Re-process rewards transactions for customers if the rewards assignment has issues.';

  @flags.number({ description: 'payment transaction Id' })
  public transactionId: number;

  public static readonly settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 1000;

    try {
      const [{ count: totalRecords }] = await this.getBaseQuery().count('*').pojo<CountType>();

      if (!totalRecords) {
        this.logger.info('No records found to process');
        process.exit(0);
      }

      const totalPage = Math.ceil(totalRecords / batchSize);

      for (let i = 0; i < totalPage; i++) {
        const offset = i * batchSize;
        const transactions = await this.getBaseQuery()
          .select([
            PaymentTransaction.queryColumn('id'),
            PaymentTransaction.queryColumn('transactionStatus'),
            PaymentTransaction.queryColumn('orderId'),
            PaymentTransaction.queryColumn('meta'),
            PaymentTransaction.queryColumn('voucherId'),
            PaymentTransaction.queryColumn('customerId'),
            RewardsTransaction.queryColumn('status'),
            `${PaymentTransaction.queryColumn('isRefunded')} as isPaymentAmountRefunded`,
            `${RewardsTransaction.queryColumn('isCoinsRefunded')} as isRewardCoinsRefunded`,
          ])
          .pojo<RewardsTransactionReprocessDateType>()
          .orderBy(PaymentTransaction.queryColumn('createdAt'), 'asc')
          .offset(offset)
          .limit(batchSize);

        for (const [index, transaction] of transactions.entries()) {
          try {
            const voucherMaster = transaction?.meta?.voucher;
            await RewardsTransactionReprocessQueue.send({
              customerId: transaction.customer_id,
              voucherId: transaction.voucher_id,
              transactionId: transaction.id,
              meta: {
                paymentTransactionStatus: transaction.transaction_status,
                rewardTransactionStatus: transaction.status,
                isPaymentAmountRefunded: transaction.isPaymentAmountRefunded,
                isRewardCoinsRefunded: transaction.isRewardCoinsRefunded,
                orderId: transaction.order_id,
                voucherMaster,
              },
            });
          } catch (error) {
            this.logger.error(`Error processing transaction ${transaction.id}: ${error.message || error}`);
          }
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalRecords)}`);
        }
      }
    } catch (error) {
      this.logger.error(error);
    }

    this.logger.info('PROCESS STOPPED!!!');
    process.exit(0);
  }

  private getBaseQuery(): ModelQueryBuilderContract<typeof PaymentTransaction> {
    const dateTime = DateTime.now().minus({ minutes: 45 });

    return PaymentTransaction.query()
      .innerJoin(
        RewardsTransaction.table,
        RewardsTransaction.queryColumn('transactionId'),
        PaymentTransaction.queryColumn('id'),
      )
      .whereIn(RewardsTransaction.queryColumn('status'), [
        RewardsTransactionStatusEnum.FAILED,
        RewardsTransactionStatusEnum.IN_PROGRESS,
        RewardsTransactionStatusEnum.REFUND_INITIATED,
      ])
      .whereNotNull(PaymentTransaction.queryColumn('voucherId'))
      .whereNull(RewardsTransaction.queryColumn('bookingTransactionId'))
      .if(this.transactionId, (ifQuery) => {
        ifQuery.andWhere(RewardsTransaction.queryColumn('transactionId'), this.transactionId);
      })
      .andWhereNotIn(PaymentTransaction.queryColumn('transactionStatus'), [
        PaymentTransactionStatusEnum.PENDING,
        PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
      ])
      .andWhere(RewardsTransaction.queryColumn('isCoinsRefunded'), false)
      .if(!this.transactionId, (ifQuery) => {
        ifQuery.andWhere(PaymentTransaction.queryColumn('createdAt'), '<', dateTime.toSQL());
        ifQuery.andWhere(PaymentTransaction.queryColumn('createdAt'), '>=', dateTime.minus({ days: 3 }).toSQL());
      });
  }
}
