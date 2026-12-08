import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import RewardAnalysisReportsQueueLog from 'App/Models/RewardAnalysisReportsQueueLog';
import { RewardsAnalysisReportEnum } from 'Contracts/enums/Rewards';
import FailedRewardsTransactionReport from 'App/Reports/Rewards/FailedRewardsTransactionReport';
import PendingRewardsStatusUpdateReport from 'App/Reports/Rewards/PendingRewardsStatusUpdateReport';
import FailedRewardsAssignmentReport from 'App/Reports/Rewards/FailedRewardsAssignmentReport';
import CustomerWithCoinsOnHoldReport from 'App/Reports/Rewards/CustomerWithCoinsOnHoldReport';
import PendingAirpayStatusUpdateReport from 'App/Reports/Rewards/PendingAirpayStatusUpdateReport';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import EmailQueue, { EmailQueueOptions } from './EmailQueue';
import Zip from 'App/Utils/Zip';
import fs from 'fs';
import os from 'os';
import path from 'path';

type PayloadType = { rewardsAnalysisQueueLogId: number };

export type RewardAnalysisReportGenerationPayloadType = {
  reportIds: RewardsAnalysisReportEnum[];
  fromDate: string;
  toDate: string;
};

class RewardAnalysisReportsQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError(
    { rewardsAnalysisQueueLogId }: PayloadType,
    error: Record<string, unknown>,
  ): Promise<void> {
    await RewardAnalysisReportsQueueLog.updateOneBy(
      { id: rewardsAnalysisQueueLogId },
      {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      },
    );
  }

  public async send(options: RewardAnalysisReportGenerationPayloadType): Promise<void> {
    const rewardsAnalysisQueueLog = await RewardAnalysisReportsQueueLog.create({
      params: options,
    });

    try {
      await this.add({ rewardsAnalysisQueueLogId: rewardsAnalysisQueueLog.id });
    } catch (error) {
      await this.storeError({ rewardsAnalysisQueueLogId: rewardsAnalysisQueueLog.id }, error);
    }
  }

  public async process({ rewardsAnalysisQueueLogId }: PayloadType): Promise<boolean> {
    const rewardAnalysisLog = await RewardAnalysisReportsQueueLog.find(rewardsAnalysisQueueLogId);

    if (rewardAnalysisLog?.processed) {
      return true;
    }

    if (!rewardAnalysisLog) {
      return false;
    }
    const { fromDate, toDate, reportIds } = rewardAnalysisLog.params;
    if (!reportIds.length) {
      return true;
    }
    const filePaths = [];
    try {
      for (const reportId of reportIds) {
        if (reportId === RewardsAnalysisReportEnum.FAILED_REWARDS_TRANSACTIONS_ALERT) {
          const file = await FailedRewardsTransactionReport.getReport(fromDate, toDate);
          filePaths.push(file);
        }
        if (reportId === RewardsAnalysisReportEnum.PENDING_REWARDS_STATUS_UPDATE_ALERT) {
          const file = await PendingRewardsStatusUpdateReport.getReport(fromDate);
          filePaths.push(file);
        }
        if (reportId === RewardsAnalysisReportEnum.FAILED_REWARDS_ASSIGNMENT_ALERT) {
          const file = await FailedRewardsAssignmentReport.getReport(fromDate, toDate);
          filePaths.push(file);
        }
        if (reportId === RewardsAnalysisReportEnum.PENDING_PAYMENT_STATUS_UPDATE_ALERT) {
          const file = await PendingAirpayStatusUpdateReport.getReport(fromDate);
          filePaths.push(file);
        }
        if (reportId === RewardsAnalysisReportEnum.CUSTOMER_WITH_COINS_ON_HOLD_ALERT) {
          const file = await CustomerWithCoinsOnHoldReport.getReport(fromDate);
          filePaths.push(file);
        }
      }

      const zipFilePath = path.join(os.tmpdir(), 'rewards_health_check.zip');
      const zip = await Zip.multipleFilesInOneZipUsingStreams(zipFilePath, ...filePaths);
      for (const path of filePaths) {
        await fs.promises.unlink(path);
      }

      const emailNotificationOptions: EmailQueueOptions = {
        template: EmailTemplateEnum.REWARDS_HEALTH_CHECK_REPORT,
        email: [
          'arbaz.pathan@credilio.in',
          'mrinal@credilio.in',
          'tech.support@credilio.in',
          'munjal@credilio.in',
          'manoj.chaurasiya@credilio.in',
          'rolvy@credilio.in',
        ],
        params: { date: DateTime.now().toFormat('dd-LLL-yyyy t'), attachments: [zip] },
      };
      await EmailQueue.sendInstant(emailNotificationOptions);

      Object.assign(rewardAnalysisLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });

      await rewardAnalysisLog.save();

      // delete zip after 1.5 seconds
      setTimeout(async () => {
        await fs.promises.unlink(zip);
      }, 1500);

      return true;
    } catch (error) {
      await this.storeError({ rewardsAnalysisQueueLogId: rewardAnalysisLog.id }, error);
      return false;
    }
  }
}

export default new RewardAnalysisReportsQueue();
