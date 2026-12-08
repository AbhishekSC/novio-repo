import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import Utils from 'App/Utils/Utils';
import SbmCustomerOnboardingSummaryQueueLog from 'App/Models/SbmCustomerOnboardingSummaryQueueLog';
import SbmCustomerOnboardingSummaryService from 'App/Services/SbmCustomerOnboardingSummaryService';
import { SyncSbmCustomerOnboardingType } from 'Contracts/enums/SbmSpense';

type PayloadType = { sbmCustomerOnboardingSummaryLogId: number };

class SbmCustomerOnboardingSummaryQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ sbmCustomerOnboardingSummaryLogId }: PayloadType, error: string): Promise<void> {
    await SbmCustomerOnboardingSummaryQueueLog.updateOneBy(
      { id: sbmCustomerOnboardingSummaryLogId },
      {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      },
    );
  }

  public async send({ customerId, remark }: { customerId: number; remark?: string }): Promise<void> {
    const sbmCustomerOnboardingSummaryLog = await SbmCustomerOnboardingSummaryQueueLog.create({
      customerId,
      retryCount: 0,
      remark,
    });
    try {
      await this.add({ sbmCustomerOnboardingSummaryLogId: sbmCustomerOnboardingSummaryLog.id });
    } catch (error) {
      await this.storeError(
        { sbmCustomerOnboardingSummaryLogId: sbmCustomerOnboardingSummaryLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async retry({ sbmCustomerOnboardingSummaryLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ sbmCustomerOnboardingSummaryLogId });
    } catch (error) {
      await this.storeError(
        { sbmCustomerOnboardingSummaryLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async process({ sbmCustomerOnboardingSummaryLogId }: PayloadType): Promise<boolean> {
    const sbmCustomerOnboardingSummaryLog = await SbmCustomerOnboardingSummaryQueueLog.find(
      sbmCustomerOnboardingSummaryLogId,
    );

    if (!sbmCustomerOnboardingSummaryLog) {
      return false;
    }

    try {
      if (!sbmCustomerOnboardingSummaryLog.customerId) {
        throw new Error('Customer ID is missing in the log');
      }
      if (
        sbmCustomerOnboardingSummaryLog.remark === SyncSbmCustomerOnboardingType.SBM_CUSTOMER_VKYC_STATUS_REASON_UPDATE
      ) {
        await SbmCustomerOnboardingSummaryService.updateVkycStatusReason(sbmCustomerOnboardingSummaryLog.customerId);
      } else {
        await SbmCustomerOnboardingSummaryService.syncOnboardingSummaryFromTimeline(
          sbmCustomerOnboardingSummaryLog.customerId,
        );
      }

      Object.assign(sbmCustomerOnboardingSummaryLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });
      await sbmCustomerOnboardingSummaryLog.save();
      return true;
    } catch (error) {
      await this.storeError(
        { sbmCustomerOnboardingSummaryLogId: sbmCustomerOnboardingSummaryLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }

    return true;
  }
}

export default new SbmCustomerOnboardingSummaryQueue();
