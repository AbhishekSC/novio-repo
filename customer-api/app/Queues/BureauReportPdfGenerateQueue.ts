import BureauReportPdfGenerateQueueLog from 'App/Models/BureauReportPdfGenerateQueueLog';
import Customer from 'App/Models/Customer';
import BureauApiService from 'App/Libraries/BureauApiService';
import NovioScoreApiService from 'App/Libraries/NovioScore';
import NovioScoreHelperService from 'App/Services/NovioScoreHelperService';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';

export type BureauReportPdfGeneratePayloadType = {
  bureauReportPdfGenerateQueueLogId: number;
};

export type BureauReportPdfGenerateQueueOptionsType = {
  customerId: number;
  payload: { mobile: number; fullName: string; pan?: string };
};

class BureauReportPdfGenerateQueue extends BaseKafkaQueue<BureauReportPdfGeneratePayloadType> {
  protected async storeError(
    { bureauReportPdfGenerateQueueLogId }: BureauReportPdfGeneratePayloadType,
    error: unknown,
    retryCount: number,
  ): Promise<void> {
    const errorDetails = error instanceof Error ? error.message : String(error);

    await BureauReportPdfGenerateQueueLog.validateUpdate(bureauReportPdfGenerateQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails,
      retryCount: (retryCount ?? 0) + 1,
    });
  }

  public async send(options: BureauReportPdfGenerateQueueOptionsType): Promise<void> {
    const queueLog = await BureauReportPdfGenerateQueueLog.validateCreate({
      ...options,
      retryCount: 0,
    });

    try {
      await this.add({ bureauReportPdfGenerateQueueLogId: queueLog.id });
    } catch (error) {
      await this.storeError({ bureauReportPdfGenerateQueueLogId: queueLog.id }, error, queueLog.retryCount);
    }
  }

  public async retry({ bureauReportPdfGenerateQueueLogId }: BureauReportPdfGeneratePayloadType): Promise<void> {
    const queueLog = await BureauReportPdfGenerateQueueLog.find(bureauReportPdfGenerateQueueLogId);
    if (!queueLog) {
      return;
    }

    try {
      await this.add({ bureauReportPdfGenerateQueueLogId });
    } catch (error) {
      await this.storeError({ bureauReportPdfGenerateQueueLogId }, error, queueLog.retryCount);
    }
  }

  public async process({ bureauReportPdfGenerateQueueLogId }: BureauReportPdfGeneratePayloadType): Promise<boolean> {
    const queueLog = await BureauReportPdfGenerateQueueLog.find(bureauReportPdfGenerateQueueLogId);
    if (!queueLog) {
      return false;
    }

    if (queueLog.processed) {
      return true;
    }

    try {
      const { customerId, payload } = queueLog;
      const { mobile, fullName, pan } = payload;

      const bureauSummaryResponse = await BureauApiService.getBureauSummary(customerId, mobile);
      const bureauSummary = bureauSummaryResponse?.bureauSummary;

      const pdfBureauSummary = bureauSummary
        ? NovioScoreHelperService.generatePdfBureauSummary(bureauSummary)
        : undefined;

      await NovioScoreApiService.generatePdfReport({
        customerId,
        mobile,
        pdfBureauSummary,
        customerDetails: {
          fullName,
          pan,
          mobile,
        },
        regenerate: true,
      });

      await Customer.validateUpdate(customerId, { isBureauReportPdfGenerated: true });

      Object.assign(queueLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
        errorDetails: null,
      });

      await queueLog.save();
      return true;
    } catch (error) {
      await this.storeError({ bureauReportPdfGenerateQueueLogId: queueLog.id }, error, queueLog.retryCount);
      return false;
    }
  }
}

export default new BureauReportPdfGenerateQueue();
