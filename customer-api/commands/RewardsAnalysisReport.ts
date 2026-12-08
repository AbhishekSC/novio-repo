import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import RewardAnalysisReportsQueue from 'App/Queues/RewardAnalysisReportsQueue';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { RewardsAnalysisReportEnum } from 'Contracts/enums/Rewards';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

const HOURLY_MAX_PAYMENT_FAILED_COUNT = 20;
const HOURLY_MAX_REWARDS_ASSIGNMENT_FAILED_COUNT = 5;

export default class RewardAnalysisReport extends BaseCommand {
  public static commandName = 'reward:analysis-reports';

  public static description = 'Initiate Rewards transaction, issue, assignment report';

  public static settings = {
    loadApp: true,
    stayAlive: true,
  };

  @flags.string({ description: 'Start Date for the report yyyy-MM-dd HH:mm:ss' })
  public from: string;

  @flags.string({ description: 'End Date for the report yyyy-MM-dd HH:mm:ss' })
  public to: string;

  public async run(): Promise<void> {
    this.logger.info('Process Started');

    this.from = this.from ?? DateTime.now().minus({ hours: 1 }).toFormat('yyyy-MM-dd HH:mm:ss');
    this.to = this.to ?? DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss');

    const [{ count: transactionFailedCount }] = await this.getRewardsTransactionFailedCount();
    const statusUpdatePendingCount = await this.getRewardsStatusUpdatePendingCount();
    const assignmentFailedCount = await this.getRewardsAssignmentFailedCount();
    const customerWithCoinsHoldCount = await this.getCustomerWithHoldCoinsCount();
    const [{ count: transactionStatusCount }] = await this.getPaymentTransactionStatusCount();
    const reportsToProcess: RewardsAnalysisReportEnum[] = [];
    if (transactionFailedCount && transactionFailedCount > HOURLY_MAX_PAYMENT_FAILED_COUNT) {
      reportsToProcess.push(RewardsAnalysisReportEnum.FAILED_REWARDS_TRANSACTIONS_ALERT);
    }
    if (statusUpdatePendingCount) {
      reportsToProcess.push(RewardsAnalysisReportEnum.PENDING_REWARDS_STATUS_UPDATE_ALERT);
    }
    if (assignmentFailedCount && assignmentFailedCount > HOURLY_MAX_REWARDS_ASSIGNMENT_FAILED_COUNT) {
      reportsToProcess.push(RewardsAnalysisReportEnum.FAILED_REWARDS_ASSIGNMENT_ALERT);
    }
    if (customerWithCoinsHoldCount) {
      reportsToProcess.push(RewardsAnalysisReportEnum.CUSTOMER_WITH_COINS_ON_HOLD_ALERT);
    }
    if (transactionStatusCount) {
      reportsToProcess.push(RewardsAnalysisReportEnum.PENDING_PAYMENT_STATUS_UPDATE_ALERT);
    }
    if (!reportsToProcess.length) {
      this.logger.info('Report check completed — no reports to process.');
    }

    await RewardAnalysisReportsQueue.send({ fromDate: this.from, toDate: this.to, reportIds: reportsToProcess });
    this.logger.info('Process Completed');
    process.exit(0);
  }

  public async getRewardsTransactionFailedCount(): Promise<CountType[]> {
    return PaymentTransaction.query()
      .pojo<CountType>()
      .count('*')
      .where({
        transactionStatus: PaymentTransactionStatusEnum.FAILED,
        productType: AirpayTransactionProductTypeEnum.REWARD,
      })
      .whereBetween('updated_at', [this.from, this.to]);
  }

  // RewardsTransaction now lives in reward-service — bridge instead of the
  // local query, which always returned 0 for any post-migration row. This
  // gate decides whether PENDING_REWARDS_STATUS_UPDATE_ALERT gets queued at
  // all, so the report fixed on the reward-service side was never actually
  // being triggered automatically until this was fixed too.
  public async getRewardsStatusUpdatePendingCount(): Promise<number> {
    const rows = await RewardServiceReadClient.getPendingRewardsStatusUpdateReportRows(this.from);
    return rows.length;
  }

  // CustomerReward now lives in reward-service — same gating gap as above,
  // for FAILED_REWARDS_ASSIGNMENT_ALERT.
  public async getRewardsAssignmentFailedCount(): Promise<number> {
    const rows = await RewardServiceReadClient.getFailedRewardsAssignmentReportRows(this.from, this.to);
    return rows.length;
  }

  // RewardsSummary now lives in reward-service — same gating gap as above,
  // for CUSTOMER_WITH_COINS_ON_HOLD_ALERT.
  public async getCustomerWithHoldCoinsCount(): Promise<number> {
    const rows = await RewardServiceReadClient.getCustomersWithCoinsOnHoldReportRows(this.from);
    return rows.length;
  }

  public async getPaymentTransactionStatusCount(): Promise<CountType[]> {
    return PaymentTransaction.query()
      .pojo<CountType>()
      .count('*')
      .where({
        productType: AirpayTransactionProductTypeEnum.REWARD,
      })
      .andWhereIn(`${PaymentTransaction.columnName('transactionStatus')}`, [
        PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
        PaymentTransactionStatusEnum.DROPPED,
        PaymentTransactionStatusEnum.INCOMPLETE,
        PaymentTransactionStatusEnum.BOUNCED,
        PaymentTransactionStatusEnum.NO_RECORDS,
        PaymentTransactionStatusEnum.OTHER,
        PaymentTransactionStatusEnum.REFUND_INITIATED,
        PaymentTransactionStatusEnum.PENDING,
      ])
      .whereRaw(`${PaymentTransaction.columnName('createdAt')} < '${this.from}'`);
  }
}
