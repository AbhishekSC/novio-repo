import { validator } from '@ioc:Adonis/Core/Validator';
import Database from '@ioc:Adonis/Lucid/Database';
import SpendVoucherCode from 'App/Models/SpendVoucherCode';
import SpendVoucherCodeQueueLog from 'App/Models/SpendVoucherCodeQueueLog';
import SpendVoucherCodeRow from 'App/Models/SpendVoucherCodeRow';
import DocumentService from 'App/Services/DocumentService';
import Utils from 'App/Utils/Utils';
import SpendVoucherCodeRowValidator from 'App/Validators/Models/SpendVoucherCodeRowValidator';
import { SpendVoucherCodeStatusEnum } from 'Contracts/enums/SpendVoucher';
import Excel from 'exceljs';
import fs from 'fs';
import _ from 'lodash';
import { DateTime } from 'luxon';
import { SpendVoucherCodesEventOptions } from 'start/events/misc';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

type PayloadType = { logId: number };

type ValidatedSpendVoucherCodeRow = {
  id: number;
  spendVoucherMasterId: string;
  voucherCode: string;
  vendorName: string;
  vendorExpiryDate: DateTime | undefined;
};

const SpendVoucherCodeKeyMapping: Record<string, string> = {
  voucher_id: 'voucherId',
  voucher_code: 'voucherCode',
  vendor_name: 'vendorName',
  expiry_date: 'expiryDate',
};

class SpendVoucherCodesQueue extends BaseKafkaQueue<PayloadType> {
  private static readonly fileRejectedErrorMessage =
    'Import failed (all-or-nothing). No voucher codes were created. Fix rows with explicit error details and re-upload; remaining rows were skipped because the file was rejected.';

  private static readonly rowSkippedErrorMessage =
    'This row was not processed because the file was rejected due to errors in other rows.';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ logId }: PayloadType, error: any): Promise<void> {
    const errorDetails =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

    await SpendVoucherCodeQueueLog.validateUpdate(logId, {
      error: true,
      errorAt: DateTime.now(),
      success: false,
      errorDetails,
    });

    MonitoringService.logMetric({
      code: MonitoringCode.SPEND_VOUCHER_CODES_QUEUE_PROCESS,
      status: 'error',
      payload: {
        logId,
        stage: 'enqueue',
      },
      error: {
        message: errorDetails,
      },
    });
  }

  public async send(options: SpendVoucherCodesEventOptions): Promise<void> {
    const log = await SpendVoucherCodeQueueLog.validateCreate({
      adminId: options.adminId,
      documentId: options.documentId,
    });

    try {
      await this.add({ logId: log.id });
    } catch (error) {
      await this.storeError({ logId: log.id }, error);
    }
  }

  public async process(payload: PayloadType): Promise<boolean> {
    const startTime = process.hrtime.bigint();
    const log = await SpendVoucherCodeQueueLog.find(payload.logId);
    if (!log) {
      return false;
    }

    let filePath: string | null = null;

    try {
      const isCompleted = log.isCompleted;
      if (isCompleted) {
        return true;
      }

      await log.load('document');
      if (!log.document) {
        throw { message: 'Document not found' };
      }

      const uploadedFileName = log.document.getStoreInfoKey();
      filePath = await DocumentService.download(uploadedFileName);

      await this.storeRowWiseData(filePath, log.id);

      const spendVoucherCodeRows = await SpendVoucherCodeRow.findManyBy({
        logId: log.id,
      });

      if (!spendVoucherCodeRows.length) {
        MonitoringService.logMetric({
          code: MonitoringCode.SPEND_VOUCHER_CODES_QUEUE_PROCESS,
          status: 'success',
          responseTime: Utils.ms(startTime, process.hrtime.bigint()),
          payload: {
            logId: log.id,
            totalRows: 0,
            validRows: 0,
            invalidRows: 0,
          },
        });

        return true;
      }

      const { hasErrors, validatedRows } = await this.validateRowsForProcessing(spendVoucherCodeRows);
      if (hasErrors) {
        const invalidRows = spendVoucherCodeRows.length - validatedRows.length;

        await this.markAllValidRowsAsRejected(log.id);
        await SpendVoucherCodeQueueLog.validateUpdate(log.id, {
          success: false,
          error: true,
          isCompleted: true,
          errorAt: DateTime.now(),
          errorDetails: SpendVoucherCodesQueue.fileRejectedErrorMessage,
        });

        MonitoringService.logMetric({
          code: MonitoringCode.SPEND_VOUCHER_CODES_QUEUE_PROCESS,
          status: 'error',
          responseTime: Utils.ms(startTime, process.hrtime.bigint()),
          payload: {
            logId: log.id,
            totalRows: spendVoucherCodeRows.length,
            validRows: validatedRows.length,
            invalidRows,
          },
          error: {
            message: SpendVoucherCodesQueue.fileRejectedErrorMessage,
          },
        });

        return false;
      }

      const trx = await Database.transaction({ isolationLevel: 'read uncommitted' });
      let failedRowId: number | null = null;
      let currentRowId: number | null = null;

      try {
        for (const validatedRow of validatedRows) {
          currentRowId = validatedRow.id;

          await SpendVoucherCode.create(
            {
              spendVoucherMasterId: validatedRow.spendVoucherMasterId,
              voucherCode: validatedRow.voucherCode,
              vendorName: validatedRow.vendorName,
              vendorExpiryDate: validatedRow.vendorExpiryDate,
              status: SpendVoucherCodeStatusEnum.UNASSIGNED,
            },
            { client: trx },
          );
        }

        await trx.commit();

        for (const spendVoucherCodeRow of spendVoucherCodeRows) {
          await SpendVoucherCodeRow.validateUpdate(spendVoucherCodeRow.id, {
            success: true,
            error: false,
          });
        }

        await SpendVoucherCodeQueueLog.validateUpdate(log.id, {
          success: true,
          error: false,
          isCompleted: true,
          errorAt: null,
          errorDetails: null,
        });

        MonitoringService.logMetric({
          code: MonitoringCode.SPEND_VOUCHER_CODES_QUEUE_PROCESS,
          status: 'success',
          responseTime: Utils.ms(startTime, process.hrtime.bigint()),
          payload: {
            logId: log.id,
            totalRows: spendVoucherCodeRows.length,
            validRows: validatedRows.length,
            invalidRows: 0,
          },
        });

        return true;
      } catch (error) {
        failedRowId = currentRowId;
        await trx.rollback();

        const failedRowMessage = Utils.getErrorDetails(error);
        await this.markRowsAsRejected(spendVoucherCodeRows, failedRowId, failedRowMessage);

        await SpendVoucherCodeQueueLog.validateUpdate(log.id, {
          success: false,
          error: true,
          isCompleted: true,
          errorAt: DateTime.now(),
          errorDetails: SpendVoucherCodesQueue.fileRejectedErrorMessage,
        });

        MonitoringService.logMetric({
          code: MonitoringCode.SPEND_VOUCHER_CODES_QUEUE_PROCESS,
          status: 'error',
          responseTime: Utils.ms(startTime, process.hrtime.bigint()),
          payload: {
            logId: log.id,
            totalRows: spendVoucherCodeRows.length,
            validRows: validatedRows.length,
            invalidRows: spendVoucherCodeRows.length - validatedRows.length,
          },
          error: {
            message: failedRowMessage,
          },
        });

        return false;
      }
    } catch (error) {
      const errorDetails = Utils.getErrorDetails(error);

      Object.assign(log, {
        success: false,
        error: true,
        errorAt: DateTime.now(),
        isCompleted: true,
        errorDetails,
      });
      await log.save();

      MonitoringService.logMetric({
        code: MonitoringCode.SPEND_VOUCHER_CODES_QUEUE_PROCESS,
        status: 'error',
        responseTime: Utils.ms(startTime, process.hrtime.bigint()),
        payload: {
          logId: log.id,
        },
        error: {
          message: errorDetails,
        },
      });

      return false;
    } finally {
      if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  }

  private async markAllValidRowsAsRejected(logId: number): Promise<void> {
    const spendVoucherCodeRows = await SpendVoucherCodeRow.findManyBy({ logId });

    for (const spendVoucherCodeRow of spendVoucherCodeRows) {
      if (spendVoucherCodeRow.error) {
        continue;
      }

      await SpendVoucherCodeRow.validateUpdate(spendVoucherCodeRow.id, {
        success: false,
        error: true,
        errorDetails: SpendVoucherCodesQueue.rowSkippedErrorMessage,
      });
    }
  }

  private async markRowsAsRejected(
    spendVoucherCodeRows: SpendVoucherCodeRow[],
    failedRowId: number | null,
    failedRowMessage: string,
  ): Promise<void> {
    for (const spendVoucherCodeRow of spendVoucherCodeRows) {
      let errorDetails = SpendVoucherCodesQueue.rowSkippedErrorMessage;
      if (failedRowId === spendVoucherCodeRow.id) {
        errorDetails = failedRowMessage;
      }

      await SpendVoucherCodeRow.validateUpdate(spendVoucherCodeRow.id, {
        success: false,
        error: true,
        errorDetails,
      });
    }
  }

  private async validateRowsForProcessing(
    spendVoucherCodeRows: SpendVoucherCodeRow[],
  ): Promise<{ hasErrors: boolean; validatedRows: ValidatedSpendVoucherCodeRow[] }> {
    const validatedRows: ValidatedSpendVoucherCodeRow[] = [];
    let hasErrors = false;
    const voucherCodeCount = _.countBy(
      spendVoucherCodeRows
        .filter((spendVoucherCodeRow) => !spendVoucherCodeRow.error)
        .map((spendVoucherCodeRow) => spendVoucherCodeRow.voucherCode),
    );

    for (const spendVoucherCodeRow of spendVoucherCodeRows) {
      if (spendVoucherCodeRow.error) {
        hasErrors = true;
        continue;
      }

      try {
        const validatedData = await validator.validate(
          new SpendVoucherCodeRowValidator({
            ...spendVoucherCodeRow.toObject(),
          }),
        );

        if (!validatedData.voucherId || !validatedData.voucherCode || !validatedData.vendorName) {
          throw new Error('Voucher row is missing required fields');
        }

        if (validatedData.voucherCode && voucherCodeCount[validatedData.voucherCode] > 1) {
          throw new Error('Voucher code is duplicated in file');
        }

        validatedRows.push({
          id: spendVoucherCodeRow.id,
          spendVoucherMasterId: validatedData.voucherId,
          voucherCode: validatedData.voucherCode,
          vendorName: validatedData.vendorName,
          vendorExpiryDate: validatedData.expiryDate
            ? SpendVoucherCodesQueue.formatVoucherExpiryDate(validatedData.expiryDate)
            : undefined,
        });
      } catch (error) {
        hasErrors = true;

        await SpendVoucherCodeRow.validateUpdate(spendVoucherCodeRow.id, {
          success: false,
          error: true,
          errorDetails: Utils.getErrorDetails(error),
        });
      }
    }

    return { hasErrors, validatedRows };
  }

  public async storeRowWiseData(filePath: string, logId: number): Promise<boolean> {
    const fileStream = fs.createReadStream(filePath);

    const workbook = new Excel.Workbook();
    await workbook.xlsx.read(fileStream);
    const worksheet = workbook.worksheets[0];

    const headers = worksheet.getRow(1).values as string[];

    let isError = false;

    // validations check if file is not empty and has headers
    if (worksheet.actualRowCount < 2) {
      throw { message: 'File is empty' };
    }

    for (let i = 2; i <= worksheet.actualRowCount; i++) {
      const row = worksheet.getRow(i).values as unknown[];

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawData: Record<string, any> = {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stringData: Record<string, any> = {};
      headers.forEach((header, index) => {
        const key = SpendVoucherCodeKeyMapping[header] ?? header;
        rawData[key] = ['expiryDate'].includes(key)
          ? DateTime.fromJSDate(row[index] as Date).isValid
            ? DateTime.fromJSDate(row[index] as Date).toFormat('dd/MM/yyyy')
            : row[index]
          : row[index];
        stringData[key] = ['expiryDate'].includes(key)
          ? DateTime.fromJSDate(row[index] as Date).isValid
            ? DateTime.fromJSDate(row[index] as Date).toFormat('dd/MM/yyyy')
            : row[index]
          : String(row[index]);
      });

      try {
        await SpendVoucherCodeRow.validateCreate({
          ...stringData,
          logId,
          success: true,
        });
      } catch (error) {
        isError = true;

        await SpendVoucherCodeRow.create({
          ...stringData,
          logId,
          error: true,
          errorDetails: Utils.getErrorDetails(error),
        });
      }
    }

    return isError;
  }

  public static formatVoucherExpiryDate(date: string): DateTime {
    const parsedDate = DateTime.fromFormat(date, 'dd/MM/yyyy').isValid
      ? DateTime.fromFormat(date, 'dd/MM/yyyy')
      : DateTime.fromFormat(date, 'dd/MM/yy').isValid
      ? DateTime.fromFormat(date, 'dd/MM/yy')
      : DateTime.fromISO(date).isValid
      ? DateTime.fromISO(date)
      : DateTime.invalid('Invalid expiry date');

    if (!parsedDate.isValid) {
      throw new Error('Invalid expiry date');
    }

    // Expiry date should not be in the past
    if (parsedDate.endOf('day') < DateTime.local()) {
      throw new Error('Expiry date cannot be in the past');
    }

    return parsedDate;
  }
}

export default new SpendVoucherCodesQueue();
