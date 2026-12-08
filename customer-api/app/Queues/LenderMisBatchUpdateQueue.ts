import { BaseKafkaQueue } from './BaseKafkaQueue';
import { MisBatchUpdateEventOptions } from 'start/events/misc';
import BatchUpdateLogService from 'App/Services/BatchUpdateLogService';
import BatchUpdateLog from 'App/Models/BatchUpdateLog';
import LenderMisBatchUpdateRowService from 'App/Services/LenderMisBatchUpdateRowService';
import BatchUpdate from 'App/Models/BatchUpdate';
import LenderMisProcessService from 'App/Services/LenderMis/LenderMisProcessService';
import { BaseLenderMisProcess } from 'App/Services/LenderMis/BaseLenderMisProcess';
import { LenderEnum } from 'Contracts/enums/Lender';
import CredilioGildMis from 'App/Models/CredilioGildMis';
import { UpdateProfileDataPayloadType } from 'App/Libraries/CleverTapSbm/uploadProfile';
import Event from '@ioc:Adonis/Core/Event';

type PayloadType = { batchUpdateLogId: number };

type ProcessPayloadType = {
  batchUpdateLogId: number;
};

type CleverTapUpdateProfileDataType = UpdateProfileDataPayloadType & {
  monthlyLimitUtilizedPercentage: number;
};

class LenderMisBatchUpdateQueue extends BaseKafkaQueue<PayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected storeError({ batchUpdateLogId }: PayloadType, error: any): Promise<void> {
    return BatchUpdateLogService.storeError(batchUpdateLogId, error);
  }

  public async send(options: MisBatchUpdateEventOptions): Promise<void> {
    const batchUpdateLog = await BatchUpdateLog.create(options);
    try {
      await this.add({ batchUpdateLogId: batchUpdateLog.id });
    } catch (error) {
      await this.storeError({ batchUpdateLogId: batchUpdateLog.id }, error);
    }
  }

  public async process(payload: ProcessPayloadType): Promise<boolean> {
    const batchLog = await BatchUpdateLog.find(payload.batchUpdateLogId);
    if (!batchLog) {
      return false;
    }

    await batchLog.load('batch');
    await batchLog.load('document');

    await LenderMisBatchUpdateRowService.storeLenderMisFile({
      lenderId: batchLog.batch?.lenderId,
      filePath: batchLog.document?.fileInfo?.storeName,
      batchId: batchLog.batchId,
    });

    const lenderMisProcessService = new LenderMisProcessService();
    const process: BaseLenderMisProcess = await lenderMisProcessService.getLenderMisClass(LenderEnum.CREDILIO_GILD);
    const constants = process.getConstants();

    const successIds = [];
    let successCount = batchLog.batch.successCount;
    const isComplete = batchLog.batch.isComplete;
    if (isComplete) {
      return true;
    }

    const batchUpdateRows = await CredilioGildMis.findManyBy({ batchId: batchLog.batch.id, error: false });
    if (!batchUpdateRows.length) {
      return true;
    }

    const batchSize = constants.batchSize;
    const loopSize = Math.ceil(batchUpdateRows.length / batchSize);

    for (let i = 0; i < loopSize; i++) {
      const startIdx = i * batchSize;
      const endIdx = Math.min((i + 1) * batchSize, batchUpdateRows.length);
      const currentBatch = batchUpdateRows.slice(startIdx, endIdx);
      for (const batchUpdateRow of currentBatch) {
        const monthlyLimitUtilizedPercentage = LenderMisBatchUpdateRowService.calculateLimitUtilized({
          creditLimitRange: batchUpdateRow.creditLimitRange,
          tranAmtInCurrMnthRange: batchUpdateRow.transactionAmountInCurrentMonthRange,
        });

        const payload: CleverTapUpdateProfileDataType = {
          reportDate: batchUpdateRow.reportDate,
          contactNumber: batchUpdateRow.contactNumber,
          creditLimitRange: batchUpdateRow.creditLimitRange,
          ageBucket: batchUpdateRow.ageBucket,
          topUpFdCount: batchUpdateRow.topUpFdCount,
          topUpFdCountInCurrentMonth: batchUpdateRow.topUpFdCountInCurrentMonth,
          cardIssueDate: batchUpdateRow.cardIssueDate,
          billGeneratedDate: batchUpdateRow.billGeneratedDate,
          physicalCard: batchUpdateRow.physicalCard,
          virtualCard: batchUpdateRow.virtualCard,
          activeCard: batchUpdateRow.activeCard,
          closed: batchUpdateRow.closed,
          firstTransactionDone: batchUpdateRow.firstTransactionDone,
          transactionDoneInCurrentMonth: batchUpdateRow.transactionDoneInCurrentMonth,
          transactionAmountInCurrentMonthRange: batchUpdateRow.transactionAmountInCurrentMonthRange,
          transactionDoneInPreviousMonth: batchUpdateRow.transactionDoneInPreviousMonth,
          transactionAmountInPreviousMonthRange: batchUpdateRow.transactionAmountInPreviousMonthRange,
          totalOutstandingRange: batchUpdateRow.totalOutstandingRange,
          pendingAmountStatus: batchUpdateRow.pendingAmountStatus,
          daysPastDue: batchUpdateRow.daysPastDue,
          monthlyLimitUtilizedPercentage,
        };

        Event.emit('clevertap:update_customer_profile', payload);
        successIds.push(batchUpdateRow.id);
        successCount++;
      }
    }

    if (successIds.length > 0) {
      await CredilioGildMis.query().whereIn('id', successIds).update({ success: true });
    }

    await BatchUpdate.validateUpdate(batchLog.batch.id, {
      successCount,
      isComplete: true,
    });

    await BatchUpdateLog.validateUpdate(batchLog.id, {
      success: true,
    });

    return true;
  }
}

export default new LenderMisBatchUpdateQueue();
