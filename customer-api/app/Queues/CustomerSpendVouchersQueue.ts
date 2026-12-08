import { validator } from '@ioc:Adonis/Core/Validator';
import Database from '@ioc:Adonis/Lucid/Database';
import CustomerSpendVoucher from 'App/Models/CustomerSpendVoucher';
import CustomerSpendVoucherQueueLog from 'App/Models/CustomerSpendVoucherQueueLog';
import CustomerSpendVoucherRow from 'App/Models/CustomerSpendVoucherRow';
import SpendVoucherMaster from 'App/Models/SpendVoucherMaster';
import CustomerService from 'App/Services/CustomerService';
import DocumentService from 'App/Services/DocumentService';
import Utils from 'App/Utils/Utils';
import CustomerSpendVoucherRowValidator from 'App/Validators/Models/CustomerSpendVoucherRowValidator.';
import CustomerSpendVoucherUpdateValidator from 'App/Validators/Models/CustomerSpendVoucherUpdateValidator';
import { CustomerSpendVoucherStatusEnum, SpendVoucherTypeEnum } from 'Contracts/enums/SpendVoucher';
import { CountType } from 'Contracts/types/Core';
import Excel from 'exceljs';
import fs from 'fs';
import _ from 'lodash';
import { DateTime } from 'luxon';
import { SpendVoucherCodesEventOptions } from 'start/events/misc';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

type PayloadType = { logId: number };

const CustomerSpendVoucherKeyMapping: Record<string, string> = {
  customer_code: 'customerCode',
  is_qualified: 'isQualified',
  voucher_id: 'voucherId',
  benefit_code: 'benefitCode',
};

type ValidatedCustomerSpendVoucherRow = {
  id: number;
  customerId: number;
  customerCode: string;
  voucherId: string;
  voucherType: SpendVoucherTypeEnum;
  isQualified: string;
  benefitCode: string;
};

class CustomerSpendVouchersQueue extends BaseKafkaQueue<PayloadType> {
  private static readonly fileRejectedLogMessage =
    'Import failed (all-or-nothing). No customer spend vouchers were processed. Fix rows with explicit error details and re-upload; remaining rows were skipped because the file was rejected.';

  private static readonly rowRejectedErrorMessage = 'Not processed because the file contains one or more invalid rows.';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ logId }: PayloadType, error: any): Promise<void> {
    const errorDetails =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

    await CustomerSpendVoucherQueueLog.validateUpdate(logId, {
      error: true,
      errorAt: DateTime.now(),
      success: false,
      errorDetails,
    });

    MonitoringService.logMetric({
      code: MonitoringCode.CUSTOMER_SPEND_VOUCHERS_QUEUE_PROCESS,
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
    const log = await CustomerSpendVoucherQueueLog.validateCreate({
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
    const log = await CustomerSpendVoucherQueueLog.find(payload.logId);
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

      const customerSpendVoucherRows = await CustomerSpendVoucherRow.findManyBy({
        logId: log.id,
      });

      if (!customerSpendVoucherRows.length) {
        await CustomerSpendVoucherQueueLog.validateUpdate(log.id, {
          success: true,
          error: false,
          isCompleted: true,
          errorAt: null,
          errorDetails: null,
        });

        MonitoringService.logMetric({
          code: MonitoringCode.CUSTOMER_SPEND_VOUCHERS_QUEUE_PROCESS,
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

      const { hasErrors, validatedRows } = await this.validateRowsForProcessing(customerSpendVoucherRows);

      if (hasErrors) {
        const invalidRows = customerSpendVoucherRows.length - validatedRows.length;

        await this.markAllValidRowsAsRejected(customerSpendVoucherRows);
        await CustomerSpendVoucherQueueLog.validateUpdate(log.id, {
          success: false,
          error: true,
          isCompleted: true,
          errorAt: DateTime.now(),
          errorDetails: CustomerSpendVouchersQueue.fileRejectedLogMessage,
        });

        MonitoringService.logMetric({
          code: MonitoringCode.CUSTOMER_SPEND_VOUCHERS_QUEUE_PROCESS,
          status: 'error',
          responseTime: Utils.ms(startTime, process.hrtime.bigint()),
          payload: {
            logId: log.id,
            totalRows: customerSpendVoucherRows.length,
            validRows: validatedRows.length,
            invalidRows,
          },
          error: {
            message: CustomerSpendVouchersQueue.fileRejectedLogMessage,
          },
        });

        return false;
      }

      const trx = await Database.transaction({ isolationLevel: 'read uncommitted' });
      let failedRowId: number | null = null;
      let currentRowId: number | null = null;
      let isTransactionCommitted = false;

      try {
        for (const validatedRow of validatedRows) {
          currentRowId = validatedRow.id;

          const isQualified = validatedRow.isQualified === 'Yes';

          const customerSpendVoucher = await CustomerSpendVoucher.query()
            .where({
              customerId: validatedRow.customerId,
              status: CustomerSpendVoucherStatusEnum.LOCKED,
              isQualified: false,
              spendVoucherMasterId: validatedRow.voucherId,
              benefitCode: validatedRow.benefitCode,
            })
            .first();

          const spendVoucherMaster = await SpendVoucherMaster.find(validatedRow.voucherId);

          if (!spendVoucherMaster) {
            throw new Error(`Spend Voucher Master with id ${validatedRow.voucherId} does not exist`);
          }

          if (!customerSpendVoucher) {
            throw new Error(
              `No locked spend voucher found for customer with id ${validatedRow.customerId} and Spend Voucher Master with id ${validatedRow.voucherId}`,
            );
          }

          if (customerSpendVoucher.startDate >= DateTime.now()) {
            throw new Error(
              `Spend voucher for customer with id ${
                validatedRow.customerId
              } has not started yet (starts on ${customerSpendVoucher.startDate.toISODate()})`,
            );
          }

          if (customerSpendVoucher.endDate.plus({ days: 90 }) <= DateTime.now()) {
            throw new Error(
              `Spend voucher for customer with id ${
                validatedRow.customerId
              } has expired (grace period ended on ${customerSpendVoucher.endDate.plus({ days: 90 }).toISODate()})`,
            );
          }

          const validatedData = await validator.validate(
            new CustomerSpendVoucherUpdateValidator({
              isQualified,
              qualifiedAt: DateTime.now(),
              expiryDate: DateTime.now().plus({ days: spendVoucherMaster?.voucherValidityDays || 30 }),
              status: isQualified
                ? CustomerSpendVoucherStatusEnum.QUALIFIED
                : CustomerSpendVoucherStatusEnum.NOT_QUALIFIED,
              voucherType: validatedRow.voucherType as SpendVoucherTypeEnum,
            }),
          );

          Object.assign(customerSpendVoucher, validatedData);

          await customerSpendVoucher.useTransaction(trx).save();
        }

        await trx.commit();
        isTransactionCommitted = true;

        const qualifiedRows = validatedRows.filter((row) => row.isQualified === 'Yes');
        if (qualifiedRows.length > 0) {
          const uniqueMasterIds = [...new Set(qualifiedRows.map((row) => row.voucherId))];
          const spendVoucherMasters = await SpendVoucherMaster.query().whereIn('id', uniqueMasterIds);
          const masterMap = new Map(spendVoucherMasters.map((master) => [master.id, master]));

          for (const qualifiedRow of qualifiedRows) {
            const master = masterMap.get(qualifiedRow.voucherId);
            const eventPayload = {
              customerId: qualifiedRow.customerId,
              voucherId: qualifiedRow.voucherId,
              voucherTitle: master?.voucherTitle,
              voucherType: qualifiedRow.voucherType,
              voucherBenefit: master?.voucherBenefit,
            };

            await CleverTapQueue.send({ ...eventPayload, step: CleverTapEventEnum.CT_SPEND_VOUCHER_ASSIGNED });
            await MixPanelQueue.send({ ...eventPayload, step: MixPanelEventsEnum.MP_SPEND_VOUCHER_ASSIGNED });
          }
        }

        for (const customerSpendVoucherRow of customerSpendVoucherRows) {
          await CustomerSpendVoucherRow.validateUpdate(customerSpendVoucherRow.id, {
            success: true,
            error: false,
          });
        }

        await CustomerSpendVoucherQueueLog.validateUpdate(log.id, {
          success: true,
          error: false,
          isCompleted: true,
          errorAt: null,
          errorDetails: null,
        });

        MonitoringService.logMetric({
          code: MonitoringCode.CUSTOMER_SPEND_VOUCHERS_QUEUE_PROCESS,
          status: 'success',
          responseTime: Utils.ms(startTime, process.hrtime.bigint()),
          payload: {
            logId: log.id,
            totalRows: customerSpendVoucherRows.length,
            validRows: validatedRows.length,
            invalidRows: 0,
          },
        });

        return true;
      } catch (error) {
        if (!isTransactionCommitted) {
          failedRowId = currentRowId;
          await trx.rollback();

          const failedRowMessage = Utils.getErrorDetails(error);
          await this.markRowsAsRejected(customerSpendVoucherRows, failedRowId, failedRowMessage);

          await CustomerSpendVoucherQueueLog.validateUpdate(log.id, {
            success: false,
            error: true,
            isCompleted: true,
            errorAt: DateTime.now(),
            errorDetails: CustomerSpendVouchersQueue.fileRejectedLogMessage,
          });

          MonitoringService.logMetric({
            code: MonitoringCode.CUSTOMER_SPEND_VOUCHERS_QUEUE_PROCESS,
            status: 'error',
            responseTime: Utils.ms(startTime, process.hrtime.bigint()),
            payload: {
              logId: log.id,
              totalRows: customerSpendVoucherRows.length,
              validRows: validatedRows.length,
              invalidRows: customerSpendVoucherRows.length - validatedRows.length,
            },
            error: {
              message: failedRowMessage,
            },
          });

          return false;
        }

        const postCommitErrorMessage = Utils.getErrorDetails(error);

        MonitoringService.logMetric({
          code: MonitoringCode.CUSTOMER_SPEND_VOUCHERS_QUEUE_PROCESS,
          status: 'error',
          responseTime: Utils.ms(startTime, process.hrtime.bigint()),
          payload: {
            logId: log.id,
            totalRows: customerSpendVoucherRows.length,
            validRows: validatedRows.length,
            invalidRows: 0,
            stage: 'post_commit_side_effects',
          },
          error: {
            message: postCommitErrorMessage,
          },
        });

        return true;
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
        code: MonitoringCode.CUSTOMER_SPEND_VOUCHERS_QUEUE_PROCESS,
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

  private async markAllValidRowsAsRejected(customerSpendVoucherRows: CustomerSpendVoucherRow[]): Promise<void> {
    for (const customerSpendVoucherRow of customerSpendVoucherRows) {
      const customerSpendVoucherRowData = await CustomerSpendVoucherRow.find(customerSpendVoucherRow.id);
      if (customerSpendVoucherRowData?.error) {
        continue;
      }

      await CustomerSpendVoucherRow.validateUpdate(customerSpendVoucherRow.id, {
        success: false,
        error: true,
        errorDetails: CustomerSpendVouchersQueue.rowRejectedErrorMessage,
      });
    }
  }

  private async markRowsAsRejected(
    customerSpendVoucherRows: CustomerSpendVoucherRow[],
    failedRowId: number | null,
    failedRowMessage: string,
  ): Promise<void> {
    for (const customerSpendVoucherRow of customerSpendVoucherRows) {
      let errorDetails = CustomerSpendVouchersQueue.rowRejectedErrorMessage;
      if (failedRowId === customerSpendVoucherRow.id) {
        errorDetails = failedRowMessage;
      }

      await CustomerSpendVoucherRow.validateUpdate(customerSpendVoucherRow.id, {
        success: false,
        error: true,
        errorDetails,
      });
    }
  }

  public async storeRowWiseData(filePath: string, logId: number): Promise<boolean> {
    const fileStream = fs.createReadStream(filePath);

    const workbook = new Excel.Workbook();
    await workbook.xlsx.read(fileStream);
    const worksheet = workbook.worksheets[0];

    const headers = worksheet.getRow(1).values as string[];

    if (worksheet.actualRowCount < 2) {
      throw new Error('File is empty');
    }

    let isError = false;

    for (let i = 2; i <= worksheet.actualRowCount; i++) {
      const row = worksheet.getRow(i).values as unknown[];

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawData: Record<string, any> = {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stringData: Record<string, any> = {};
      headers.forEach((header, index) => {
        const key = CustomerSpendVoucherKeyMapping[header] ?? header;
        rawData[key] = row[index] === null || row[index] === undefined ? null : row[index];
        stringData[key] = row[index] === null || row[index] === undefined ? null : String(row[index]);
      });

      try {
        await CustomerSpendVoucherRow.validateCreate({
          ...stringData,
          logId,
          success: true,
        });
      } catch (error) {
        isError = true;

        await CustomerSpendVoucherRow.create({
          ...stringData,
          logId,
          error: true,
          errorDetails: Utils.getErrorDetails(error),
        });
      }
    }

    return isError;
  }

  private async validateRowsForProcessing(
    customerSpendVoucherRows: CustomerSpendVoucherRow[],
  ): Promise<{ hasErrors: boolean; validatedRows: ValidatedCustomerSpendVoucherRow[] }> {
    const validatedRows: ValidatedCustomerSpendVoucherRow[] = [];
    let hasErrors = false;

    for (const customerSpendVoucherRow of customerSpendVoucherRows) {
      if (customerSpendVoucherRow.error) {
        hasErrors = true;
        continue;
      }

      try {
        const validatedData = await validator.validate(
          new CustomerSpendVoucherRowValidator({
            ...customerSpendVoucherRow.toObject(),
          }),
        );

        const customer = await CustomerService.getCustomerByCode(validatedData.customerCode);

        if (!customer) {
          throw new Error(`Customer with code ${validatedData.customerCode} does not exist`);
        }

        const { isCardIssued: isCardIssuedUser } = await CustomerService.hasCardIssued(customer.id);

        if (!isCardIssuedUser) {
          throw new Error(`Customer with code ${validatedData.customerCode} is not a card issued user`);
        }

        const spendVoucherMaster = await SpendVoucherMaster.find(validatedData.voucherId);

        if (!spendVoucherMaster) {
          throw new Error(`Spend Voucher Master with id ${validatedData.voucherId} does not exist`);
        }

        if (validatedData.voucherId && spendVoucherMaster && !spendVoucherMaster.isActive) {
          throw new Error(`Spend Voucher Master with id ${validatedData.voucherId} is not active`);
        }

        if (validatedData.voucherId && spendVoucherMaster && validatedData.benefitCode) {
          const allowedBenefitCodes = spendVoucherMaster.allowedBenefitCodes || [];
          if (!allowedBenefitCodes.includes(validatedData.benefitCode)) {
            throw new Error(
              `Benefit code ${validatedData.benefitCode} is not allowed for Spend Voucher Master with id ${validatedData.voucherId}`,
            );
          }
        }

        if (!['Yes', 'No'].includes(validatedData.isQualified)) {
          throw new Error(
            `Invalid value for isQualified: ${validatedData.isQualified} it should be either 'Yes' or 'No'`,
          );
        }

        const [{ count }] = await CustomerSpendVoucher.query()
          .pojo<CountType>()
          .count('*')
          .where('customer_id', customer.id)
          .whereIn('status', [CustomerSpendVoucherStatusEnum.QUALIFIED, CustomerSpendVoucherStatusEnum.CLAIMED])
          .where('spend_voucher_master_id', validatedData.voucherId);

        if (count >= spendVoucherMaster?.maxRedemptionLimit) {
          throw new Error(
            `Customer with code ${validatedData.customerCode} has already redeemed Spend Voucher Master with id ${validatedData.voucherId}`,
          );
        }

        await this.checkDuplicateVoucherEntries(validatedData, validatedRows);

        validatedRows.push({
          id: customerSpendVoucherRow.id,
          customerId: customer.id,
          customerCode: validatedData.customerCode,
          voucherId: validatedData.voucherId,
          voucherType: spendVoucherMaster.voucherType,
          isQualified: validatedData.isQualified,
          benefitCode: validatedData.benefitCode,
        });
      } catch (error) {
        hasErrors = true;

        await CustomerSpendVoucherRow.validateUpdate(customerSpendVoucherRow.id, {
          success: false,
          error: true,
          errorDetails: Utils.getErrorDetails(error),
        });
      }
    }

    return { hasErrors, validatedRows };
  }

  public async checkDuplicateVoucherEntries(
    data: {
      customerCode: string;
      voucherId: string;
      isQualified: string;
      benefitCode: string;
    },
    rows: {
      customerCode: string;
      voucherId: string;
      isQualified: string;
      benefitCode: string;
    }[],
  ): Promise<void> {
    const key = `${data.customerCode}|${data.voucherId}|${data.benefitCode}`;

    const isDuplicate = rows.some((row) => `${row.customerCode}|${row.voucherId}|${row.benefitCode}` === key);

    if (!isDuplicate) {
      const customer = await CustomerService.getCustomerByCode(data.customerCode);

      if (!customer) {
        throw new Error(`Customer with code ${data.customerCode} does not exist`);
      }

      const now = DateTime.now().toJSDate();

      const eligibleLockedEntry = await CustomerSpendVoucher.query()
        .where('customer_id', customer.id)
        .where('spend_voucher_master_id', data.voucherId)
        .where('benefit_code', data.benefitCode)
        .where('status', CustomerSpendVoucherStatusEnum.LOCKED)
        .where('is_qualified', false)
        .andWhere('start_date', '<=', now)
        .andWhereRaw(`end_date + interval '90 days' >= ?`, [now])
        .first();

      const existingEntryQuery = CustomerSpendVoucher.query()
        .where('customer_id', customer.id)
        .where('spend_voucher_master_id', data.voucherId)
        .where('benefit_code', data.benefitCode)
        .whereIn('status', [CustomerSpendVoucherStatusEnum.QUALIFIED, CustomerSpendVoucherStatusEnum.CLAIMED]);

      if (eligibleLockedEntry) {
        existingEntryQuery.whereNot('id', eligibleLockedEntry.id);
      }

      const existingEntry = await existingEntryQuery.first();

      if (existingEntry) {
        throw new Error(
          `Duplicate entry for Customer Code ${data.customerCode}, Voucher Id ${data.voucherId} and Benefit Code ${data.benefitCode} already exists in the database`,
        );
      }
    }

    if (isDuplicate) {
      throw new Error(
        `Duplicate entry for Customer Code ${data.customerCode}, Voucher Id ${data.voucherId} and Benefit Code ${data.benefitCode} in the same file`,
      );
    }
  }
}

export default new CustomerSpendVouchersQueue();
