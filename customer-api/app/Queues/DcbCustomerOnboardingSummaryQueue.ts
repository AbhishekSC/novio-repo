import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import Utils from 'App/Utils/Utils';
import DcbCustomerOnboardingSummaryQueueLog from 'App/Models/DcbCustomerOnboardingSummaryQueueLog';
import DcbCustomerOnboardingSummaryService from 'App/Services/DcbCustomerOnboardingSummaryService';

type PayloadType = { dcbCustomerOnboardingSummaryLogId: number };

class DcbCustomerOnboardingSummaryQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ dcbCustomerOnboardingSummaryLogId }: PayloadType, error: string): Promise<void> {
    await DcbCustomerOnboardingSummaryQueueLog.updateOneBy(
      { id: dcbCustomerOnboardingSummaryLogId },
      {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      },
    );
  }

  public async send(customerId: number): Promise<void> {
    const dcbCustomerOnboardingSummaryLog = await DcbCustomerOnboardingSummaryQueueLog.create({
      customerId,
      retryCount: 0,
    });
    try {
      await this.add({ dcbCustomerOnboardingSummaryLogId: dcbCustomerOnboardingSummaryLog.id });
    } catch (error) {
      await this.storeError(
        { dcbCustomerOnboardingSummaryLogId: dcbCustomerOnboardingSummaryLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async retry({ dcbCustomerOnboardingSummaryLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ dcbCustomerOnboardingSummaryLogId });
    } catch (error) {
      await this.storeError(
        { dcbCustomerOnboardingSummaryLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async process({ dcbCustomerOnboardingSummaryLogId }: PayloadType): Promise<boolean> {
    const dcbCustomerOnboardingSummaryLog = await DcbCustomerOnboardingSummaryQueueLog.find(
      dcbCustomerOnboardingSummaryLogId,
    );

    if (!dcbCustomerOnboardingSummaryLog) {
      return false;
    }

    try {
      if (!dcbCustomerOnboardingSummaryLog.customerId) {
        throw new Error('Customer ID is missing in the log');
      }
      await DcbCustomerOnboardingSummaryService.syncOnboardingSummaryFromTimeline(
        dcbCustomerOnboardingSummaryLog.customerId,
      );
      Object.assign(dcbCustomerOnboardingSummaryLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });
      await dcbCustomerOnboardingSummaryLog.save();
      return true;
    } catch (error) {
      await this.storeError(
        { dcbCustomerOnboardingSummaryLogId: dcbCustomerOnboardingSummaryLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }

    return true;
  }
}

export default new DcbCustomerOnboardingSummaryQueue();
