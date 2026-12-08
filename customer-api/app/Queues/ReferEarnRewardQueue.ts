import { BaseKafkaQueue } from './BaseKafkaQueue';
import { ReferEarnRewardEventOptions } from 'start/events/misc';
import ReferEarnRewardQueueLog from 'App/Models/ReferEarnRewardQueueLog';
import ReferEarnRewardRow from 'App/Models/ReferEarnRewardRow';
import { DateTime } from 'luxon';
import DocumentService from 'App/Services/DocumentService';
import { validator } from '@ioc:Adonis/Core/Validator';
import ReferEarnRewardRowValidator from 'App/Validators/Models/ReferEarnRewardRowValidator';
import Utils from 'App/Utils/Utils';
import _ from 'lodash';
import ReferEarnPayoutProcessQueue from './ReferEarnPayoutProcessQueue';

type PayloadType = { referEarnRewardQueueId: number };

export const ReferEarnRewardKeyMapping: Record<string, string> = {
  Id: 'referralTransactionId',
  'vpa id': 'vpaId',
  'novio ID': 'novioId',
  'Mobile no': 'mobileNumber',
  Name: 'name',
  Type: 'type',
  'Referee novio id': 'refereeNovioId',
  'Card issued date': 'cardIssuedDate',
  Lender: 'lender',
  'FD Amount': 'fdAmount',
  'Campaign Name': 'campaignName',
  'Payment Amount': 'paymentAmount',
  'Payment Status': 'paymentStatus',
  'Payment Date': 'paymentDate',
  UTR: 'utr',
  Remarks: 'remarks',
  Comment: 'comment',
  'Credilio Lead ID': 'credilioLeadId',
};

class ReferEarnRewardQueue extends BaseKafkaQueue<PayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ referEarnRewardQueueId }: PayloadType, error: any): Promise<void> {
    const errorDetails =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

    await ReferEarnRewardQueueLog.validateUpdate(referEarnRewardQueueId, {
      error: true,
      errorAt: DateTime.now(),
      success: false,
      isCompleted: true,
      errorDetails,
    });
  }

  public async send(options: ReferEarnRewardEventOptions): Promise<void> {
    const log = await ReferEarnRewardQueueLog.validateCreate(options);
    try {
      await this.add({ referEarnRewardQueueId: log.id });
    } catch (error) {
      await this.storeError({ referEarnRewardQueueId: log.id }, error);
    }
  }

  public async process(payload: { referEarnRewardQueueId: number }): Promise<boolean> {
    const referEarnRewardQueueLog = await ReferEarnRewardQueueLog.find(payload.referEarnRewardQueueId);
    if (!referEarnRewardQueueLog) {
      return false;
    }

    try {
      await referEarnRewardQueueLog.load('document');
      if (!referEarnRewardQueueLog.document) {
        throw { message: 'Document not found' };
      }

      const isCompleted = referEarnRewardQueueLog.isCompleted;
      if (isCompleted) {
        return true;
      }

      const uploadedFileName = referEarnRewardQueueLog.document.getStoreInfoKey();
      const filePath = await DocumentService.download(uploadedFileName);

      const isInvalidData = await this.storeRowWiseData(filePath, referEarnRewardQueueLog.id);
      if (isInvalidData) {
        throw { message: 'Invalid Data' };
      }

      const referEarnRewardRows = await ReferEarnRewardRow.findManyBy({
        referEarnRewardQueueId: referEarnRewardQueueLog.id,
      });
      if (!referEarnRewardRows.length) {
        return true;
      }

      for (const referEarnRewardRow of referEarnRewardRows) {
        await ReferEarnPayoutProcessQueue.send({
          referEarnRowId: referEarnRewardRow.id,
        });
      }

      await ReferEarnRewardQueueLog.validateUpdate(referEarnRewardQueueLog.id, {
        success: true,
        isCompleted: true,
      });
      return true;
    } catch (error) {
      await this.storeError({ referEarnRewardQueueId: referEarnRewardQueueLog.id }, error);

      return false;
    }
  }

  public async storeRowWiseData(filePath: string, referEarnRewardQueueId: number): Promise<boolean> {
    const csvRows = await Utils.csvToJson<Record<string, string>>(filePath);
    let isError = false;

    for (const row of csvRows) {
      const stringData: Record<string, unknown> = {};

      for (const [header, value] of Object.entries(row)) {
        const key = ReferEarnRewardKeyMapping[header] ?? header;

        if (key === 'referralTransactionId') {
          const transactionId = value ? (value.startsWith('#') ? value.substring(1) : value) : value;
          stringData['referralTransactionId'] = transactionId ? Number(transactionId) : null;
        } else {
          stringData[key] = value ? value.replace('#', '') : null;
        }
      }

      try {
        await validator.validate(new ReferEarnRewardRowValidator(stringData));
        await ReferEarnRewardRow.validateCreate({
          ...stringData,
          referEarnRewardQueueId: referEarnRewardQueueId,
          response: 'validated',
        });
      } catch (error) {
        isError = true;
        await ReferEarnRewardRow.create({
          ...stringData,
          referEarnRewardQueueId: referEarnRewardQueueId,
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

export default new ReferEarnRewardQueue();
