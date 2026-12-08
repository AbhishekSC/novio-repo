import { BaseKafkaQueue } from './BaseKafkaQueue';
import DcbEarnedRewardsQueueLog from 'App/Models/DcbEarnedRewardsQueueLog';
import { DateTime } from 'luxon';
import DocumentService from 'App/Services/DocumentService';
import Database from '@ioc:Adonis/Lucid/Database';
import DcbEarnedRewardsRow from 'App/Models/DcbEarnedRewardsRow';
import _ from 'lodash';
import DcbFileParserService, { FileValidationResultType } from 'App/Services/DcbFileParserService';
import { DcbFileStatusEnum } from 'Contracts/enums/DcbRewards';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailReportTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import RewardServiceDcbEarnTriggerProducer from 'App/Kafka/Producers/RewardServiceDcbEarnTriggerProducer';
import { validator } from '@ioc:Adonis/Core/Validator';
import Excel from 'exceljs';
import os from 'os';
import path from 'path';
import fs from 'fs';
import DcbEarnedRewardsRowCreateValidator from 'App/Validators/Models/DcbEarnedRewardsRowCreateValidator';
import { FileIngestionErrorTypeLabels, FileIngestionErrorTypeDescriptions } from 'Contracts/enums/FileIngestion';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

type PayloadType = { queueLogId: number };

export type DcbEarnedRewardsEventOptions = {
  documentId: number;
  fileLogId: number;
  reportingDate: Date;
};

export const dcbEarnRewardsHeadersMapping: Record<string, string> = {
  'Transaction ID': 'transactionId',
  'Entity ID': 'entityId',
  'From Date': 'fromDateTime',
  'To Date': 'toDateTime',
  'Points Earned': 'pointsEarned',
  'Date of Reporting': 'reportingDate',
  'Row Number': 'rowNumber',
  Valid: 'isValid',
  'Validation Errors': 'validationErrors',
  'Processing Status': 'processingStatus',
  'Error Details': 'errorDetails',
};

class DcbEarnedRewardsQueue extends BaseKafkaQueue<PayloadType> {
  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    if (typeof error === 'object' && error !== null && 'message' in error) {
      const errorMessage = (error as { message?: unknown }).message;
      return typeof errorMessage === 'string' ? errorMessage : String(errorMessage);
    }

    return String(error);
  }

  private getErrorDetails(error: unknown): string {
    if (typeof error === 'object' && error !== null && 'messages' in error) {
      const errorMessages = (error as { messages?: unknown }).messages;
      if (_.isObject(errorMessages)) {
        return Object.entries(errorMessages as Record<string, unknown>)
          .map((msg) => msg.join(' - '))
          .join(',');
      }

      if (errorMessages) {
        return String(errorMessages);
      }
    }

    return this.getErrorMessage(error);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ queueLogId }: PayloadType, error: any): Promise<void> {
    await DcbEarnedRewardsQueueLog.validateUpdate(queueLogId, {
      error: true,
      errorAt: DateTime.now(),
      status: DcbFileStatusEnum.FAILED,
      errorDetails: { error: this.getErrorDetails(error) },
    });
  }

  public async send(options: DcbEarnedRewardsEventOptions): Promise<void> {
    // Create queue log with reference to existing file log
    const queueLog = await DcbEarnedRewardsQueueLog.validateCreate({
      documentId: options.documentId,
      fileLogId: options.fileLogId,
      reportingDate: DateTime.fromJSDate(options.reportingDate),
      status: DcbFileStatusEnum.DOWNLOADED,
      fileName: '', // Will be updated from document
    });

    try {
      await this.add({ queueLogId: queueLog.id });
    } catch (error) {
      await this.storeError({ queueLogId: queueLog.id }, error);
    }
  }

  public async process(payload: { queueLogId: number }): Promise<boolean> {
    const queueLog = await DcbEarnedRewardsQueueLog.find(payload.queueLogId);
    if (!queueLog) {
      return false;
    }

    try {
      // Load document and fileLog
      await queueLog.load('document');
      await queueLog.load('fileLog');
      if (!queueLog.document) {
        throw { message: 'Document not found' };
      }

      // Check if already completed
      if (queueLog.processed) {
        return true;
      }

      // Update file name from document in both logs
      if (!queueLog.fileName) {
        const docFileInfo = queueLog.document.fileInfo as Record<string, unknown>;
        const fileName = (docFileInfo?.originalName as string) || 'unknown.xlsx';
        queueLog.fileName = fileName;
        await queueLog.save();

        if (queueLog.fileLog) {
          queueLog.fileLog.fileName = fileName;
          await queueLog.fileLog.save();
        }
      }

      // Download file from S3
      const uploadedFileName = queueLog.document.getStoreInfoKey();
      const filePath = await DocumentService.download(uploadedFileName);

      // Validate file before parsing
      const validationResult = await DcbFileParserService.validateEarnFile(filePath);

      if (!validationResult.isValid) {
        const errorDetails = validationResult.errorMessage || 'File validation failed';
        const failedState = {
          error: true,
          errorAt: DateTime.now(),
          status: DcbFileStatusEnum.FAILED,
          processed: true,
          errorDetails,
        };

        Object.assign(queueLog, failedState);
        await queueLog.save();
        if (queueLog.fileLog) {
          Object.assign(queueLog.fileLog, failedState);
          await queueLog.fileLog.save();
        }

        MonitoringService.logMetric({
          code: MonitoringCode.DCB_EARN_REWARDS_PROCESSING,
          status: 'error',
          payload: { fileLogId: queueLog.id, fileName: queueLog.fileName, stage: 'file_validation' },
          error: { errorType: validationResult.errorType, message: errorDetails },
        });

        await this.sendFileExtractionErrorEmail(queueLog.id, validationResult);
        return false;
      }

      MonitoringService.logMetric({
        code: MonitoringCode.DCB_EARN_REWARDS_PROCESSING,
        status: 'success',
        payload: { fileLogId: queueLog.id, fileName: queueLog.fileName, stage: 'started' },
      });

      // Parse and store row-wise data
      queueLog.status = DcbFileStatusEnum.PARSING;
      await queueLog.save();
      if (queueLog.fileLog) {
        queueLog.fileLog.status = DcbFileStatusEnum.PARSING;
        await queueLog.fileLog.save();
      }

      const { hasErrors, totalCount, invalidCount } = await this.storeRowWiseData(
        filePath,
        queueLog.id,
        queueLog.fileLogId,
      );

      if (totalCount === 0) {
        throw { message: 'No records found in file' };
      }

      queueLog.totalRecords = totalCount;
      queueLog.failedRecords = invalidCount;
      queueLog.status = DcbFileStatusEnum.PROCESSING;
      await queueLog.save();

      if (queueLog.fileLog) {
        queueLog.fileLog.totalRecords = totalCount;
        queueLog.fileLog.failedRecords = invalidCount;
        queueLog.fileLog.status = DcbFileStatusEnum.PROCESSING;
        await queueLog.fileLog.save();
      }

      await DcbEarnedRewardsRow.query()
        .where(DcbEarnedRewardsRow.columnName('dcbEarnedRewardsQueueLogId'), queueLog.id)
        .where(DcbEarnedRewardsRow.columnName('isValid'), false)
        .update({
          processingStatus: 'SKIPPED',
          processingError: 'Row skipped due to validation errors',
          processedAt: DateTime.local(),
        });

      const validRows = await DcbEarnedRewardsRow.query()
        .where(DcbEarnedRewardsRow.columnName('dcbEarnedRewardsQueueLogId'), queueLog.id)
        .where(DcbEarnedRewardsRow.columnName('isValid'), true);

      let forwardedCount = 0;
      let errorCount = 0;

      for (const dcbRow of validRows) {
        const rowTrx = await Database.transaction();
        try {
          const dcbCustomerDetail = await DcbCustomerDetail.query()
            .where('entityId', dcbRow.entityId)
            .preload('customer')
            .first();

          if (!dcbCustomerDetail || !dcbCustomerDetail.customer) {
            throw new Error(`DCB Customer not found for Entity ID: ${dcbRow.entityId}`);
          }

          const dcbCustomer = dcbCustomerDetail.customer;

          const pointsEarnedNum = parseFloat(dcbRow.pointsEarned) || 0;
          const coins = Math.round(pointsEarnedNum);

          const fromDateTime = DateTime.fromFormat(dcbRow.fromDateTime, 'yyyy-MM-dd');
          const earnedDate = fromDateTime.isValid ? fromDateTime.toJSDate() : new Date();

          // Coin-ledger crediting has migrated to novio-reward-service. This
          // row's own file-parse bookkeeping (below, in rowTrx) stays local —
          // only the revert+credit call is forwarded. A successful publish
          // here only means reward-service received the row, not that it
          // credited it — the row stays AWAITING_REWARD_SERVICE_ACK until
          // DcbEarnAckConsumerHandler hears the real outcome back.
          await RewardServiceDcbEarnTriggerProducer.send({
            customerId: dcbCustomer.id,
            earnedDate: earnedDate.toISOString(),
            coins,
            dcbTransactionId: dcbRow.transactionId,
            dcbEntityId: dcbRow.entityId,
            rowId: dcbRow.id,
            meta: {
              dcbEarnedRewards: {
                rowId: dcbRow.id,
                transactionId: dcbRow.transactionId,
                entityId: dcbRow.entityId,
                fromDate: dcbRow.fromDateTime,
                toDate: dcbRow.toDateTime,
                reportingDate: dcbRow.reportingDate,
                rowNumber: dcbRow.rowNumber,
                fileLogId: queueLog.fileLogId,
              },
            },
          });

          dcbRow.processingStatus = 'AWAITING_REWARD_SERVICE_ACK';
          dcbRow.processedAt = DateTime.local();
          await dcbRow.useTransaction(rowTrx).save();

          await rowTrx.commit();
          forwardedCount++;
        } catch (error) {
          await rowTrx.rollback();
          const errorMessage = this.getErrorMessage(error);
          errorCount++;
          dcbRow.processingStatus = 'FAILED';
          dcbRow.processingError = errorMessage;
          dcbRow.processedAt = DateTime.local();
          await dcbRow.save();

          MonitoringService.logMetric({
            code: MonitoringCode.DCB_EARN_REWARDS_PROCESSING,
            status: 'error',
            payload: {
              fileLogId: queueLog.id,
              rowId: dcbRow.id,
              entityId: dcbRow.entityId,
              transactionId: dcbRow.transactionId,
              stage: 'row_failed',
            },
            error: { message: errorMessage },
          });
        }
      }

      void forwardedCount;

      // If every row failed the local (pre-forward) checks, there's nothing
      // to wait on and this finalizes immediately, same as before. If any
      // row was forwarded, this instead marks the file
      // AWAITING_REWARD_SERVICE_ACK and returns — the report/email fire later,
      // from DcbEarnAckConsumerHandler, once every forwarded row has a real
      // outcome.
      await this.finalizeIfComplete(queueLog.id);

      return !hasErrors;
    } catch (error) {
      // Generate error report if possible
      let reportFilePath: string | undefined;
      try {
        reportFilePath = await this.generateReport(queueLog.id);
      } catch (reportError) {
        console.error('Failed to generate error report:', reportError);
      }

      Object.assign(queueLog, {
        error: true,
        errorAt: DateTime.now(),
        status: DcbFileStatusEnum.FAILED,
        processed: true,
        errorDetails: this.getErrorDetails(error),
      });
      await queueLog.save();

      if (queueLog.fileLog) {
        Object.assign(queueLog.fileLog, {
          error: true,
          errorAt: DateTime.now(),
          status: DcbFileStatusEnum.FAILED,
          processed: true,
          errorDetails: this.getErrorDetails(error),
        });
        await queueLog.fileLog.save();
      }

      MonitoringService.logMetric({
        code: MonitoringCode.DCB_EARN_REWARDS_PROCESSING,
        status: 'error',
        payload: { fileLogId: queueLog.id, fileName: queueLog.fileName, stage: 'failed' },
        error: {
          message:
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (error as any).messages || (error as any).message || String(error),
        },
      });

      // Send error email
      await this.sendProcessingReport(queueLog.id, 'error', reportFilePath);

      // Clean up temp file if it was generated
      if (reportFilePath) {
        // eslint-disable-next-line @typescript-eslint/no-empty-function
        await fs.promises.unlink(reportFilePath).catch(() => {});
      }

      return false;
    }
  }

  /**
   * Finalizes a DCB earn file (report + completion email) once every row
   * forwarded to reward-service has a real outcome (or none were forwarded
   * at all). Safe to call repeatedly — no-ops if the file is already
   * finalized, or if rows are still AWAITING_REWARD_SERVICE_ACK.
   */
  public async finalizeIfComplete(queueLogId: number): Promise<void> {
    const queueLog = await DcbEarnedRewardsQueueLog.find(queueLogId);
    if (!queueLog || queueLog.processed) {
      return;
    }
    await queueLog.load('fileLog');

    const awaitingCount = await DcbEarnedRewardsRow.query()
      .where(DcbEarnedRewardsRow.columnName('dcbEarnedRewardsQueueLogId'), queueLogId)
      .where(DcbEarnedRewardsRow.columnName('processingStatus'), 'AWAITING_REWARD_SERVICE_ACK')
      .count('* as total');

    if (parseInt(awaitingCount[0].$extras.total) > 0) {
      if (queueLog.status !== DcbFileStatusEnum.AWAITING_REWARD_SERVICE_ACK) {
        queueLog.status = DcbFileStatusEnum.AWAITING_REWARD_SERVICE_ACK;
        await queueLog.save();
        if (queueLog.fileLog) {
          queueLog.fileLog.status = DcbFileStatusEnum.AWAITING_REWARD_SERVICE_ACK;
          await queueLog.fileLog.save();
        }
      }
      return;
    }

    // Recompute from the rows themselves rather than trusting any counter
    // incremented earlier — this is the only place that decides the file is
    // truly done, so it has to be the source of truth.
    const processedCountResult = await DcbEarnedRewardsRow.query()
      .where(DcbEarnedRewardsRow.columnName('dcbEarnedRewardsQueueLogId'), queueLogId)
      .where(DcbEarnedRewardsRow.columnName('processingStatus'), 'PROCESSED')
      .count('* as total');
    const failedCountResult = await DcbEarnedRewardsRow.query()
      .where(DcbEarnedRewardsRow.columnName('dcbEarnedRewardsQueueLogId'), queueLogId)
      .where(DcbEarnedRewardsRow.columnName('processingStatus'), 'FAILED')
      .count('* as total');

    const processedCount = parseInt(processedCountResult[0].$extras.total);
    const errorCount = parseInt(failedCountResult[0].$extras.total);

    const reportFilePath = await this.generateReport(queueLogId);

    try {
      queueLog.processedRecords = processedCount;
      queueLog.failedRecords = errorCount;
      queueLog.status = DcbFileStatusEnum.COMPLETED;
      queueLog.processed = true;
      queueLog.processedAt = DateTime.local();
      await queueLog.save();

      if (queueLog.fileLog) {
        queueLog.fileLog.processedRecords = processedCount;
        queueLog.fileLog.failedRecords = errorCount;
        queueLog.fileLog.status = DcbFileStatusEnum.COMPLETED;
        queueLog.fileLog.processed = true;
        queueLog.fileLog.processedAt = DateTime.local();
        await queueLog.fileLog.save();
      }

      MonitoringService.logMetric({
        code: MonitoringCode.DCB_EARN_REWARDS_PROCESSING,
        status: 'success',
        payload: {
          fileLogId: queueLog.id,
          fileName: queueLog.fileName,
          stage: 'completed',
          processedRecords: processedCount,
          errorRecords: errorCount,
          totalRecords: queueLog.totalRecords,
        },
      });

      await this.sendProcessingReport(queueLog.id, 'success', reportFilePath);
    } finally {
      await fs.promises.unlink(reportFilePath).catch((err) => {
        console.error('Failed to delete temp file:', err.message);
      });
    }
  }

  /**
   * Parse file and store all rows with validation status
   */
  public async storeRowWiseData(
    filePath: string,
    queueLogId: number,
    fileLogId: number | undefined,
  ): Promise<{ hasErrors: boolean; totalCount: number; invalidCount: number }> {
    const parseResult = await DcbFileParserService.parseEarnFile(filePath);

    if (!parseResult.records || parseResult.records.length === 0) {
      throw { message: 'No valid records found in file' };
    }

    // Pre-index validation errors by Excel row number for O(1) lookup per row
    const errorsByRow = new Map<number, typeof parseResult.errors>();
    for (const err of parseResult.errors) {
      const list = errorsByRow.get(err.row) ?? [];
      list.push(err);
      errorsByRow.set(err.row, list);
    }

    let hasErrors = false;
    let invalidCount = 0;

    for (const [rowIndex, record] of parseResult.records.entries()) {
      const dataRowNumber = rowIndex + 1;
      const excelRowNumber = rowIndex + 2;

      const rowErrors = errorsByRow.get(excelRowNumber) ?? [];
      const isValid = rowErrors.length === 0;

      if (!isValid) {
        hasErrors = true;
        invalidCount++;
      }

      // Simplify error messages - just extract the message strings
      const simplifiedErrors = rowErrors.map((err) => ({
        field: err.field,
        message: err.message,
      }));

      // Extract raw data if present in error data
      const rawData = rowErrors.length > 0 && rowErrors[0].data?.rawData ? rowErrors[0].data.rawData : null;

      try {
        const validatedData = await validator.validate(
          new DcbEarnedRewardsRowCreateValidator({
            dcbEarnedRewardsQueueLogId: queueLogId,
            fileLogId,
            rowNumber: dataRowNumber,
            transactionId: record.transactionId ?? '',
            entityId: record.entityId ?? '',
            fromDateTime: record.fromDateTime,
            toDateTime: record.toDateTime,
            pointsEarned: record.pointsEarned ?? '',
            reportingDate: record.reportingDate,
            isValid,
            validationErrors: simplifiedErrors.length > 0 ? { errors: simplifiedErrors, rawData } : undefined,
            processingStatus: 'PENDING',
          }),
        );

        await DcbEarnedRewardsRow.create(validatedData);
      } catch (rowError) {
        // If storing row fails due to validation/database issues, try fallback row with error details.
        const rowErrorMessage = this.getErrorMessage(rowError);
        hasErrors = true;
        // Only count here if not already counted as invalid from file-level validation errors
        if (isValid) {
          invalidCount++;
        }
        try {
          await DcbEarnedRewardsRow.create({
            dcbEarnedRewardsQueueLogId: queueLogId,
            fileLogId,
            rowNumber: dataRowNumber,
            transactionId: record.transactionId ?? '-',
            entityId: record.entityId ?? '-',
            fromDateTime: record.fromDateTime ?? '-',
            toDateTime: record.toDateTime ?? '-',
            pointsEarned: record.pointsEarned ?? '-',
            reportingDate: record.reportingDate ?? '-',
            isValid: false,
            validationErrors: {
              errors: simplifiedErrors.length > 0 ? simplifiedErrors : [{ field: 'system', message: rowErrorMessage }],
              rawData,
            },
            processingStatus: 'PENDING',
          });
        } catch (createError) {
          console.error(
            `[DcbEarnedRewardsQueue] Failed to store row ${dataRowNumber} even with fallback. Original error: ${rowErrorMessage}. Fallback error: ${this.getErrorMessage(
              createError,
            )}`,
          );
        }
      }
    }

    return { hasErrors, totalCount: parseResult.records.length, invalidCount };
  }

  /**
   * Generate processed report
   */
  private async generateReport(queueLogId: number): Promise<string> {
    const queueLog = await DcbEarnedRewardsQueueLog.find(queueLogId);
    if (!queueLog) {
      throw new Error('Queue log not found');
    }

    // Fetch all rows
    const rawRows = await DcbEarnedRewardsRow.query()
      .where(DcbEarnedRewardsRow.columnName('dcbEarnedRewardsQueueLogId'), queueLogId)
      .orderBy(DcbEarnedRewardsRow.columnName('rowNumber'), 'asc');

    // Create Excel workbook
    const workbook = new Excel.Workbook();
    const worksheet = workbook.addWorksheet('DCB Earn Rewards Report');

    // Set headers
    const headers = [];
    for (const key of Object.keys(dcbEarnRewardsHeadersMapping)) {
      headers.push({ header: key, key: dcbEarnRewardsHeadersMapping[key] });
    }
    worksheet.columns = headers;

    // Add rows
    rawRows.forEach((row) => {
      // Check if we have raw data in validationErrors
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const validationData = row.validationErrors as any;
      const rawData = validationData?.rawData;

      worksheet.addRow({
        transactionId: rawData?.transactionId || row.transactionId,
        entityId: rawData?.entityId || row.entityId,
        fromDateTime: rawData?.fromDateTime || row.fromDateTime,
        toDateTime: rawData?.toDateTime || row.toDateTime,
        pointsEarned: rawData?.pointsEarned ?? row.pointsEarned,
        reportingDate: rawData?.reportingDate || row.reportingDate,
        rowNumber: row.rowNumber,
        isValid: row.isValid ? 'Yes' : 'No',
        validationErrors: validationData?.errors
          ? validationData.errors
              .map((err: { field: string; message: string }) => `${err.field}: ${err.message}`)
              .join('; ')
          : '',
        processingStatus: row.processingStatus || 'PENDING',
        errorDetails: row.processingError || (row.isValid ? '' : 'See Validation Errors'),
      });
    });

    // Write to temp file
    const fileName = `DCB_Earn_Rewards_Processed_${queueLog.reportingDate.toFormat(
      'yyyy-MM-dd',
    )}_${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}.xlsx`;
    const tempFilePath = path.join(os.tmpdir(), fileName);
    await workbook.xlsx.writeFile(tempFilePath);

    return tempFilePath;
  }

  /**
   * Send processing report email
   */
  private async sendProcessingReport(
    queueLogId: number,
    status: 'success' | 'error',
    reportFilePath?: string,
  ): Promise<void> {
    try {
      const queueLog = await DcbEarnedRewardsQueueLog.find(queueLogId);
      if (!queueLog) {
        return;
      }

      // Get statistics
      const totalRows = await DcbEarnedRewardsRow.query()
        .where(DcbEarnedRewardsRow.columnName('dcbEarnedRewardsQueueLogId'), queueLogId)
        .count('* as total');
      const validRows = await DcbEarnedRewardsRow.query()
        .where(DcbEarnedRewardsRow.columnName('dcbEarnedRewardsQueueLogId'), queueLogId)
        .andWhere(DcbEarnedRewardsRow.columnName('isValid'), true)
        .count('* as total');
      const invalidRows = await DcbEarnedRewardsRow.query()
        .where(DcbEarnedRewardsRow.columnName('dcbEarnedRewardsQueueLogId'), queueLogId)
        .andWhere(DcbEarnedRewardsRow.columnName('isValid'), false)
        .count('* as total');

      // Calculate statistics
      const validRowsCount = parseInt(validRows[0].$extras.total);
      const invalidRowsCount = parseInt(invalidRows[0].$extras.total);
      const processedRows = queueLog.processedRecords || 0;
      const processingErrors = queueLog.failedRecords || 0; // Only processing errors
      const pendingRows = Math.max(0, validRowsCount - processedRows - processingErrors);

      const emailOptions: EmailQueueOptions = {
        template: EmailReportTemplateEnum.DCB_EARN_REWARDS_PROCESSING_REPORT,
        email: this.getNotificationEmails(),
        params: {
          subject: `DCB Earn Rewards Processing ${status === 'success' ? 'Completed' : 'Failed'} - ${
            queueLog.fileName
          }`,
          fileName: queueLog.fileName,
          reportingDate: queueLog.reportingDate.toFormat('dd-MM-yyyy'),
          status,
          processingStatus: queueLog.status,
          totalRecords: parseInt(totalRows[0].$extras.total),
          validRecords: validRowsCount,
          invalidRecords: invalidRowsCount,
          processedRecords: processedRows,
          errorRecords: processingErrors,
          pendingRecords: pendingRows,
          errorDetails: queueLog.errorDetails ? JSON.stringify(queueLog.errorDetails, null, 2) : null,
          processedAt: queueLog.processedAt?.toFormat('dd-MM-yyyy HH:mm:ss') || 'N/A',
          errorAt: queueLog.errorAt?.toFormat('dd-MM-yyyy HH:mm:ss') || null,
          attachments: reportFilePath ? [reportFilePath] : [],
        },
      };

      await EmailQueue.sendInstant(emailOptions);
    } catch (emailError) {
      console.error('Failed to send processing report email:', emailError);
    }
  }

  /**
   * Get notification email recipients
   */
  private getNotificationEmails(): string[] {
    return [
      'kartik.shanker@credilio.in',
      'munjal@credilio.in',
      'amrita.jagtap@credilio.in',
      'rolvy@credilio.in',
      'priyanka.maurya@credilio.in',
      'tech.support@credilio.in',
    ];
  }

  /**
   * Send file extraction error email
   */
  private async sendFileExtractionErrorEmail(
    queueLogId: number,
    validationResult: FileValidationResultType,
  ): Promise<void> {
    try {
      const queueLog = await DcbEarnedRewardsQueueLog.find(queueLogId);
      if (!queueLog) {
        return;
      }

      const errorDescription = validationResult.errorType
        ? FileIngestionErrorTypeDescriptions[validationResult.errorType]
        : null;

      const emailOptions: EmailQueueOptions = {
        template: EmailReportTemplateEnum.DCB_EARN_REWARDS_PROCESSING_REPORT,
        email: this.getNotificationEmails(),
        params: {
          subject: `DCB Earn Rewards Processing Failed - ${queueLog.fileName}`,
          fileName: queueLog.fileName,
          reportingDate: queueLog.reportingDate.toFormat('dd-MM-yyyy'),
          status: 'error',
          processingStatus: DcbFileStatusEnum.FAILED,
          // File extraction specific fields
          errorType: validationResult.errorType,
          errorTypeLabel: validationResult.errorType
            ? FileIngestionErrorTypeLabels[validationResult.errorType]
            : 'Unknown Error',
          errorMessage: validationResult.errorMessage,
          errorDescription,
          errorDetails: validationResult.details ? JSON.stringify(validationResult.details, null, 2) : null,
          // Set stats to 0/N/A for file-level errors
          totalRecords: 0,
          validRecords: 0,
          invalidRecords: 0,
          processedRecords: 0,
          errorRecords: 0,
          pendingRecords: 0,
          processedAt: 'N/A',
          errorAt: DateTime.local().toFormat('dd-MM-yyyy HH:mm:ss'),
          attachments: [],
        },
      };

      await EmailQueue.sendInstant(emailOptions);
    } catch (emailError) {
      console.error('Failed to send file extraction error email:', emailError);
    }
  }
}

export default new DcbEarnedRewardsQueue();
