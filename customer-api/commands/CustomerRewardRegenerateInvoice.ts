import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Database from '@ioc:Adonis/Lucid/Database';

import CustomerReward from 'App/Models/CustomerReward';
import RewardsService from 'App/Services/RewardsService';
import Utils from 'App/Utils/Utils';
import { RewardsStatusEnum } from 'Contracts/enums/Vouchers';

type DuplicateRewardType = {
  customer_id: number;
  voucher_id: string;
  count: number;
};

type PaymentTransactionType = {
  id: number;
  customer_id: number;
  voucher_id: string;
};

export default class CustomerRewardRegenerateInvoice extends BaseCommand {
  private readonly invoiceCutoffDate = '2026-02-03 23:11:00';

  public static commandName = 'customer-reward:regenerate-invoice';

  public static description =
    'Generate invoice for customer rewards with duplicate voucher assignments (same customer_id and voucher_id with ASSIGNED status)';

  @flags.number({ description: 'Customer id' })
  public customerId: number;

  @flags.string({ description: 'provide a start date' })
  public from: string;

  @flags.string({ description: 'provide a end date' })
  public to: string;

  @flags.number({ description: 'Payment transaction id' })
  public paymentTransactionId: number;

  @flags.boolean({ description: 'Ignore invoice cutoff date filter' })
  public force: boolean;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  private async getAssignedRewards(
    customerId: number,
    voucherId: string,
    transactionId?: number,
  ): Promise<CustomerReward[]> {
    const customerRewardsQuery = CustomerReward.query()
      .where(CustomerReward.columnName('customerId'), customerId)
      .andWhere(CustomerReward.columnName('voucherId'), voucherId)
      .andWhere(CustomerReward.columnName('status'), RewardsStatusEnum.ASSIGNED)
      .if(this.customerId, (ifQuery) => {
        ifQuery.andWhere(CustomerReward.columnName('customerId'), this.customerId);
      })
      .if(this.from, (ifQuery) => {
        ifQuery.andWhere(CustomerReward.columnName('createdAt'), '>=', `${this.from} 00:00:00`);
      })
      .if(this.to, (ifQuery) => {
        ifQuery.andWhere(CustomerReward.columnName('createdAt'), '<=', `${this.to} 23:59:59`);
      })
      .orderBy(CustomerReward.columnName('createdAt'), 'asc');

    if (!this.force) {
      customerRewardsQuery.andWhere(CustomerReward.columnName('createdAt'), '<', this.invoiceCutoffDate);
    }

    if (transactionId !== undefined) {
      customerRewardsQuery.andWhere(CustomerReward.columnName('transactionId'), transactionId);
    }

    const customerRewards = await customerRewardsQuery;

    return customerRewards;
  }

  private async regenerateInvoices(customerRewards: CustomerReward[]): Promise<void> {
    for (const customerReward of customerRewards) {
      try {
        await RewardsService.getRewardInvoice({ rewardId: customerReward.id, force: true });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        this.logger.error(`Error invoice for reward_id: ${customerReward.id} error: ${errorMessage}`);
      }
    }
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 500;

    if (this.paymentTransactionId) {
      const paymentCreatedAtFilter = this.force ? '' : `AND created_at < '${this.invoiceCutoffDate}'`;

      const paymentTransactionResult = await Database.rawQuery(
        `SELECT id, customer_id, voucher_id
        FROM tbl_payment_transactions
        WHERE id = ${this.paymentTransactionId}
          AND transaction_status = 'SUCCESS'
          ${paymentCreatedAtFilter}
          ${this.customerId ? `AND customer_id = ${this.customerId}` : ''}
          ${this.from ? `AND created_at >= '${this.from} 00:00:00'` : ''}
          ${this.to ? `AND created_at <= '${this.to} 23:59:59'` : ''}
        LIMIT 1`,
      );

      const paymentTransaction = paymentTransactionResult.rows[0] as PaymentTransactionType | undefined;

      if (!paymentTransaction) {
        this.logger.warning(
          `No eligible payment transaction found for id: ${this.paymentTransactionId} with provided filters`,
        );
        this.logger.info('PROCESS STOPPED!!!');
        process.exit(0);
      }

      const customerRewards = await this.getAssignedRewards(
        paymentTransaction.customer_id,
        paymentTransaction.voucher_id,
        paymentTransaction.id,
      );

      if (!customerRewards.length) {
        this.logger.warning(
          `No ASSIGNED rewards found for payment transaction id: ${this.paymentTransactionId} (customer_id: ${paymentTransaction.customer_id}, voucher_id: ${paymentTransaction.voucher_id})`,
        );
        this.logger.info('PROCESS STOPPED!!!');
        process.exit(0);
      }

      await this.regenerateInvoices(customerRewards);

      this.logger.info(
        `Processed payment transaction id: ${this.paymentTransactionId}, rewards count: ${customerRewards.length}`,
      );
      this.logger.info('PROCESS STOPPED!!!');
      process.exit(0);
    }

    const paymentFilters: string[] = ["transaction_status = 'SUCCESS'"];

    if (!this.force) {
      paymentFilters.push(`created_at < '${this.invoiceCutoffDate}'`);
    }

    if (this.customerId) {
      paymentFilters.push(`customer_id = ${this.customerId}`);
    }
    if (this.from) {
      paymentFilters.push(`created_at >= '${this.from} 00:00:00'`);
    }
    if (this.to) {
      paymentFilters.push(`created_at <= '${this.to} 23:59:59'`);
    }

    const paymentWhereClause = paymentFilters.join(' AND ');

    const countResult = await Database.rawQuery(
      `SELECT COUNT(*) AS count FROM (
        SELECT customer_id, voucher_id
        FROM tbl_payment_transactions
        WHERE ${paymentWhereClause}
        GROUP BY customer_id, voucher_id
        HAVING COUNT(voucher_id) > 1
      ) AS duplicate_transactions`,
    );

    const customerRewardCount = countResult.rows[0].count || 0;
    const loopSize = Math.ceil(customerRewardCount / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const offset = index * batchSize;

      const customerRewardsResult = await Database.rawQuery(
        `SELECT customer_id, voucher_id, COUNT(customer_id) AS count
        FROM tbl_payment_transactions
        WHERE ${paymentWhereClause}
        GROUP BY customer_id, voucher_id
        HAVING COUNT(voucher_id) > 1
        OFFSET ${offset}
        LIMIT ${batchSize}`,
      );

      const customerRewards = customerRewardsResult.rows as DuplicateRewardType[];
      if (customerRewards.length > 0) {
        for (const [entry, data] of customerRewards.entries()) {
          try {
            const customerRewards = await this.getAssignedRewards(data.customer_id, data.voucher_id);
            await this.regenerateInvoices(customerRewards);
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.logger.error(
              `Error processing customer_id: ${data.customer_id}, voucher_id: ${data.voucher_id}, error: ${errorMessage}`,
            );
          }
          this.logger.logUpdate(
            `PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, customerRewardCount)}`,
          );
        }
      }
    }
    this.logger.info('PROCESS STOPPED!!!');
    process.exit(1);
  }
}
