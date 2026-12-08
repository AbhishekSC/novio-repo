import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import DcbTimeline from 'App/Models/DcbTimeline';
import Utils from 'App/Utils/Utils';
import { SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';
import CredilioApiService from 'App/Libraries/CredilioApi';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';

export default class StoreSpenseCardActivationDate extends BaseCommand {
  public static commandName = 'store:spense-card-activation-date';

  public static description =
    'Store card activation date from CustomerSpenseTimeline events with BANKING_CREDIT_CARD_MASKED_CARD_NUMBER';

  @flags.string({ description: 'provide a start date' })
  public from: string;

  @flags.string({ description: 'provide a end date' })
  public to: string;

  @flags.string()
  public lenderId: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED');

    let startDate = DateTime.now().minus({ days: 7 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }
    if (!this.lenderId) {
      this.logger.error('Lender is required');
      process.exit(1);
    }
    if (this.lenderId === 'SBM') {
      await this.sbmCardActivationProcess(startDate, endDate);
    } else if (this.lenderId === 'DCB') {
      await this.dcbCardActivationProcess(startDate, endDate);
    } else {
      this.logger.error('Invalid lender provided. Please provide either SBM or DCB');
      process.exit(1);
    }

    this.logger.info('PROCESS COMPLETED');
  }

  public async sbmCardActivationProcess(startDate: string, endDate: string): Promise<void> {
    const batchSize = 500;
    const totalCount = (await this.sbmSpenseCardActivationData({ startDate, endDate, countOnly: true })) as number;
    const loopSize = Math.ceil(totalCount / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const offset = index * batchSize;
      const data = (await this.sbmSpenseCardActivationData({
        startDate,
        endDate,
        batchSize,
        offset,
      })) as CustomerSpenseTimeline[];

      for (const [entryIndex, entry] of data.entries()) {
        try {
          const sbmCustomerDetails = await SbmCustomerDetail.query()
            .where(SbmCustomerDetail.columnName('customerId'), entry.customerId)
            .first();

          if (!sbmCustomerDetails) {
            this.logger.error(`No SBM summary found for customer id ${entry.customerId}`);
            continue;
          }

          await CustomerSbmSummary.updateOneBy(
            {
              customerId: entry.customerId,
            },
            {
              cardActivationDate: entry.createdAt as unknown as Date,
            },
          );

          await CredilioApiService.updateSBMAndDCBCardActivationDate(
            entry.customerId,
            sbmCustomerDetails.credilioLeadId,
            entry.createdAt.toJSDate(),
          );
        } catch (error) {
          this.logger.error(`Error updating card activation date for entry id ${entry.id}: ${error}`);
        }
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entryIndex + 1, totalCount)}`);
      }
    }
  }

  public async dcbCardActivationProcess(startDate: string, endDate: string): Promise<void> {
    const batchSize = 500;
    const totalCount = (await this.dcbSpenseCardActivationData({ startDate, endDate, countOnly: true })) as number;
    const loopSize = Math.ceil(totalCount / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const offset = index * batchSize;
      const data = (await this.dcbSpenseCardActivationData({
        startDate,
        endDate,
        batchSize,
        offset,
      })) as DcbTimeline[];

      for (const [entryIndex, entry] of data.entries()) {
        try {
          const dcbCustomerDetails = await DcbCustomerDetail.query()
            .where(DcbCustomerDetail.columnName('customerId'), entry.customerId)
            .first();

          if (!dcbCustomerDetails) {
            this.logger.error(`No DCB summary found for customer id ${entry.customerId}`);
            continue;
          }
          await CustomerDcbSummary.updateOneBy(
            {
              customerId: entry.customerId,
            },
            {
              cardActivationDate: entry.createdAt as unknown as Date,
            },
          );
          await CredilioApiService.updateSBMAndDCBCardActivationDate(
            entry.customerId,
            dcbCustomerDetails.credilioLeadId,
            entry.createdAt.toJSDate(),
          );
        } catch (error) {
          this.logger.error(`Error updating card activation date for entry id ${entry.id}: ${error}`);
        }
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entryIndex + 1, totalCount)}`);
      }
    }
  }

  public async sbmSpenseCardActivationData(payload: {
    startDate: string;
    endDate: string;
    batchSize?: number;
    offset?: number;
    countOnly?: boolean;
  }): Promise<CustomerSpenseTimeline[] | number> {
    const query = CustomerSpenseTimeline.query()
      .where(
        CustomerSpenseTimeline.columnName('eventName'),
        SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS,
      )
      .andWhereBetween(CustomerSpenseTimeline.columnName('createdAt'), [payload.startDate, payload.endDate]);

    if (payload.countOnly) {
      const [{ count }] = await query.count('* as count').pojo<CountType>();
      return count || 0;
    }
    const data = await query
      .limit(payload.batchSize || 100)
      .offset(payload.offset || 0)
      .orderBy(CustomerSpenseTimeline.columnName('createdAt'), 'asc');

    return data;
  }

  public async dcbSpenseCardActivationData(payload: {
    startDate: string;
    endDate: string;
    batchSize?: number;
    offset?: number;
    countOnly?: boolean;
  }): Promise<DcbTimeline[] | number> {
    const query = DcbTimeline.query()
      .where(DcbTimeline.columnName('eventName'), SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS)
      .andWhereBetween(DcbTimeline.columnName('createdAt'), [payload.startDate, payload.endDate]);

    if (payload.countOnly) {
      const [{ count }] = await query.count('* as count').pojo<CountType>();
      return count || 0;
    }

    const data = await query
      .limit(payload.batchSize || 100)
      .offset(payload.offset || 0)
      .orderBy(DcbTimeline.columnName('createdAt'), 'asc');

    return data;
  }
}
