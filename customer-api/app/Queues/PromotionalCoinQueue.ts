import { BaseKafkaQueue } from './BaseKafkaQueue';
import { PromotionalCoinsEventOptions } from 'start/events/misc';
import PromotionalCoinQueueLog from 'App/Models/PromotionalCoinQueueLog';
import { DateTime } from 'luxon';
import DocumentService from 'App/Services/DocumentService';
import PromotionalCoin from 'App/Models/PromotionalCoin';
import Database from '@ioc:Adonis/Lucid/Database';
import PromotionalCoinUpdateRow from 'App/Models/PromotionalCoinUpdateRow';
import _ from 'lodash';
import Excel from 'exceljs';
import { validator } from '@ioc:Adonis/Core/Validator';
import PromotionalCoinUpdateRowValidator from 'App/Validators/Models/PromotionalCoinUpdateRowValidator';
import RewardServicePromoEarnCreditProducer from 'App/Kafka/Producers/RewardServicePromoEarnCreditProducer';
import fs from 'fs';
import Customer from 'App/Models/Customer';

type PayloadType = { logId: number };

const PromotionalCoinKeyMapping: Record<string, string> = {
  Source: 'source',
  'Customer ID': 'customerCode',
  'Mobile Number': 'mobileNumber',
  'Reward Points': 'rewardPoints',
  'Start Date': 'startDate',
  'Expiry Date': 'endDate',
  'Display Message': 'displayMessage',
};

class PromotionalCoinQueue extends BaseKafkaQueue<PayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ logId }: PayloadType, error: any): Promise<void> {
    const errorDetails =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

    await PromotionalCoinQueueLog.validateUpdate(logId, {
      error: true,
      errorAt: DateTime.now(),
      success: false,
      errorDetails,
    });
  }

  public async send(options: PromotionalCoinsEventOptions): Promise<void> {
    const log = await PromotionalCoinQueueLog.validateCreate(options);
    try {
      await this.add({ logId: log.id });
    } catch (error) {
      await this.storeError({ logId: log.id }, error);
    }
  }

  public async process(payload: { logId: number }): Promise<boolean> {
    const log = await PromotionalCoinQueueLog.find(payload.logId);
    if (!log) {
      return false;
    }

    try {
      await log.load('document');
      if (!log.document) {
        throw { message: 'Document not found' };
      }

      const isCompleted = log.isCompleted;
      if (isCompleted) {
        return true;
      }

      const uploadedFileName = log.document.getStoreInfoKey();
      const filePath = await DocumentService.download(uploadedFileName);

      const isInvalidData = await this.storeRowWiseData(filePath, log.id);
      if (isInvalidData) {
        throw { message: 'Invalid Data' };
      }

      const promotionalCoinUpdateRows = await PromotionalCoinUpdateRow.findManyBy({
        logId: log.id,
      });

      if (!promotionalCoinUpdateRows.length) {
        return true;
      }

      const rowData = [];
      let isError = false;

      for (const promotionalCoinUpdateRow of promotionalCoinUpdateRows) {
        const trx = await Database.transaction({ isolationLevel: 'read uncommitted' });
        try {
          const validatedData = await validator.validate(
            new PromotionalCoinUpdateRowValidator({
              ...promotionalCoinUpdateRow.toObject(),
            }),
          );

          const customer = await Customer.findOneBy({ code: validatedData.customerCode });
          if (!customer) {
            throw 'Please provide a valid customer id';
          }

          await PromotionalCoin.create(
            {
              source: validatedData.source,
              customerId: customer.id,
              mobileNumber: validatedData.mobileNumber,
              rewardPoints: validatedData.rewardPoints,
              endDate: validatedData.endDate.endOf('day'),
              displayMessage: validatedData.displayMessage,
            },
            { client: trx },
          );

          await trx.commit();

          // Coin-ledger crediting (including the Promo bucket it creates) has
          // migrated to novio-reward-service — same documented gap as the other
          // migrated EARN paths for balanceBefore/After tracking and analytics
          // events. PromotionalCoin's own bookkeeping row (above) stays local.
          await RewardServicePromoEarnCreditProducer.send({
            customerId: customer.id,
            coins: validatedData.rewardPoints,
            source: validatedData.source,
            displayMessage: validatedData.displayMessage,
            startDate: DateTime.now().startOf('day').toISO() as string,
            endDate: validatedData.endDate.endOf('day').toISO() as string,
            meta: {
              remark: validatedData.displayMessage,
            },
            sourceReference: `promo-upload-${promotionalCoinUpdateRow.id}`,
          });

          // A successful publish only means reward-service received it, not
          // that it actually credited the coins — success/response are only
          // finalized once PromoEarnAckConsumerHandler hears the real
          // outcome back (mirrors the DCB/SBM earn ack fix).
          rowData.push({
            id: promotionalCoinUpdateRow.id,
            error: false,
            response: 'pending',
            awaitingRewardServiceAck: true,
          });
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (error: any) {
          isError = true;
          await trx.rollback();
          rowData.push({
            id: promotionalCoinUpdateRow.id,
            success: false,
            error: true,
            response:
              error.messages && _.isObject(error.messages)
                ? Object.entries(error.messages)
                    .map((msg) => msg.join(' - '))
                    .join(',')
                : error.messages || error.message || error,
          });
        }
      }

      for (const data of rowData) {
        await PromotionalCoinUpdateRow.validateUpdate(data.id, _.omit(data, 'id'));
      }

      const errorAt = isError ? { errorAt: DateTime.now(), errorDetails: 'Invalid Data' } : {};
      await PromotionalCoinQueueLog.validateUpdate(log.id, {
        success: !isError,
        error: isError,
        isCompleted: true,
        ...errorAt,
      });

      return !isError;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      Object.assign(log, {
        success: false,
        error: true,
        errorAt: DateTime.now(),
        isCompleted: true,
        errorDetails:
          error.messages && _.isObject(error.messages)
            ? Object.entries(error.messages)
                .map((msg) => msg.join(' - '))
                .join(',')
            : error.messages || error.message || error,
      });
      await log.save();

      return false;
    }
  }

  public async storeRowWiseData(filePath: string, logId: number): Promise<boolean> {
    const fileStream = fs.createReadStream(filePath);

    const workbook = new Excel.Workbook();
    await workbook.xlsx.read(fileStream);
    const worksheet = workbook.worksheets[0];

    const headers = worksheet.getRow(1).values as string[];

    let isError = false;

    for (let i = 2; i <= worksheet.actualRowCount; i++) {
      const row = worksheet.getRow(i).values as unknown[];

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawData: Record<string, any> = {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stringData: Record<string, any> = {};
      headers.forEach((header, index) => {
        const key = PromotionalCoinKeyMapping[header] ?? header;
        const value = row[index];
        if (key === 'displayMessage') {
          rawData[key] = value ? String(value).trim() : undefined;
          stringData[key] = value ? String(value).trim() : undefined;
          return;
        }
        rawData[key] = ['endDate'].includes(key)
          ? DateTime.fromJSDate(value as Date).isValid
            ? DateTime.fromJSDate(value as Date).toFormat('dd/MM/yyyy')
            : value
          : value;
        stringData[key] = ['endDate'].includes(key)
          ? DateTime.fromJSDate(value as Date).isValid
            ? DateTime.fromJSDate(value as Date).toFormat('dd/MM/yyyy')
            : value
          : String(value);
      });

      try {
        await validator.validate(new PromotionalCoinUpdateRowValidator(rawData));
        const customer = await Customer.findOneBy({ code: rawData.customerCode });
        if (customer) {
          await customer.load('mobile');
          if (customer.mobile?.mobile !== Number(rawData.mobileNumber)) {
            throw 'Mobile number and customer id mismatch';
          }
        }

        await PromotionalCoinUpdateRow.validateCreate({
          ...stringData,
          logId,
          response: 'validated',
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (error: any) {
        isError = true;

        await PromotionalCoinUpdateRow.create({
          ...stringData,
          logId,
          error: true,
          response:
            error.messages && _.isObject(error.messages)
              ? Object.entries(error.messages)
                  .map((msg) => msg.join(' - '))
                  .join(',')
              : error.messages || error.message || error,
        });
      }
    }

    return isError;
  }
}

export default new PromotionalCoinQueue();
