import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import IobCreditCardDataPurgeQueue from 'App/Queues/IobCreditCardDataPurgeQueue';
import { CountType } from 'Contracts/types/Core';
import Utils from 'App/Utils/Utils';
import Customer from 'App/Models/Customer';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import { IobStatusEnum } from 'Contracts/enums/Iob';

export default class IobCcDataPurge extends BaseCommand {
  public static commandName = 'iob-cc:data-purge';

  public static description = 'Command to purge IOB Credit Card data';

  public static settings = {
    loadApp: true,
  };

  @flags.number({ description: 'Batch size for processing applications' })
  public batchSize: number;

  @flags.array({ description: 'Specific application IDs to purge (comma-separated)' })
  public customerid: number[];

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS RUNNING');

    try {
      if (this.customerid && this.customerid.length) {
        this.logger.info(`Processing ${this.customerid.length} application(s)`);

        for (const custId of this.customerid) {
          const customerId = custId as number;

          if (isNaN(customerId)) {
            this.logger.error(`Invalid customer ID: ${custId}`);
            continue;
          }

          const customer = await Customer.find(customerId);
          if (!customer) {
            this.logger.error(`Cannot find customer with ID: ${customerId}`);
            continue;
          }

          const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
          if (!iobCustomerDetail) {
            this.logger.error(`Cannot find IOB customer details for customer ID: ${customerId}`);
            continue;
          }

          const isEligible = await this.isApplicationEligibleForPurge(iobCustomerDetail);
          if (!isEligible.eligible) {
            this.logger.error(`Customer ID ${customerId} is not eligible for purge. Reason: ${isEligible.reason}`);
            continue;
          }

          await IobCreditCardDataPurgeQueue.send({
            customerId: customer.id,
            iobCustomerDetailId: iobCustomerDetail.id,
          });

          this.logger.info(`Queued purge for customer ID: ${customerId}`);
        }
      } else {
        await this.processInBatches();
      }
    } catch (error) {
      this.logger.error(`Error in processing. Error: ${error}`);
      process.exit();
    }

    this.logger.info('PROCESS STOPPED');
  }

  public async processInBatches(): Promise<void> {
    const batchSize = this.batchSize ?? 100;

    const [{ count }] = await this.getIobApplicationQuery().pojo<CountType>().count('*');

    if (!count) {
      this.logger.error('Cannot find applications.');
      return;
    }

    this.logger.info(`Total ${count} applications to process.`);

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const applications = await this.getIobApplicationQuery()
        .orderBy('createdAt', 'asc')
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, application] of applications.entries()) {
        try {
          await IobCreditCardDataPurgeQueue.send({
            customerId: application.customerId,
            iobCustomerDetailId: application.id,
          });
          this.logger.logUpdate(`PURGE PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        } catch (error) {
          this.logger.error(`Error in processing application ${application.id}, error: ${error}`);
        }
      }
    }
  }

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  public getIobApplicationQuery() {
    const rejectedApplicationDate = DateTime.now().minus({ days: 5 }).toString();
    const issuedApplicationDate = DateTime.now().minus({ days: 1 }).toString();
    const inProgressApplicationDate = DateTime.now().minus({ days: 30 }).toString();

    return IobCustomerDetail.query()
      .where({
        isPurged: false,
      })
      .andWhere((andWhere) => {
        andWhere
          .where((cardIssuedQuery) => {
            cardIssuedQuery
              .where('status', IobStatusEnum.CARD_ISSUED)
              .andWhere('cardIssuedDate', '<=', issuedApplicationDate);
          })
          .orWhere((rejectedQuery) => {
            rejectedQuery
              .where('status', IobStatusEnum.APPLICATION_REJECTED)
              .andWhere('rejectedDate', '<=', rejectedApplicationDate);
          })
          .orWhere((expiredQuery) => {
            expiredQuery
              .whereNotIn('status', [
                IobStatusEnum.APPLICATION_REJECTED,
                IobStatusEnum.CARD_ISSUED,
                IobStatusEnum.APPLICATION_SUBMITTED,
              ])
              .andWhere('updatedAt', '<=', inProgressApplicationDate);
          });
      });
  }

  public async isApplicationEligibleForPurge(
    iobCustomerDetails: IobCustomerDetail,
  ): Promise<{ eligible: boolean; reason: string }> {
    const rejectedApplicationDate = DateTime.now().minus({ days: 5 });
    const issuedApplicationDate = DateTime.now().minus({ days: 1 });
    const inProgressApplicationDate = DateTime.now().minus({ days: 30 });

    if (iobCustomerDetails.isPurged) {
      return { eligible: false, reason: 'Application is already purged' };
    }

    if (iobCustomerDetails.status === IobStatusEnum.CARD_ISSUED) {
      if (!iobCustomerDetails.cardIssuedDate) {
        return { eligible: false, reason: 'Card issued but cardIssuedDate is missing' };
      }
      const cardIssuedDate = DateTime.fromJSDate(iobCustomerDetails.cardIssuedDate as unknown as Date);
      if (cardIssuedDate > issuedApplicationDate) {
        return {
          eligible: false,
          reason: `Card issued date (${cardIssuedDate.toFormat(
            'yyyy-MM-dd',
          )}) is within 1 day. Must wait until ${issuedApplicationDate.toFormat('yyyy-MM-dd')}`,
        };
      }
      return { eligible: true, reason: 'Card issued more than 1 day ago' };
    }

    if (iobCustomerDetails.status === IobStatusEnum.APPLICATION_REJECTED) {
      if (!iobCustomerDetails.rejectedDate) {
        return { eligible: false, reason: 'Application rejected but rejectedDate is missing' };
      }
      const rejectedDate = DateTime.fromJSDate(iobCustomerDetails.rejectedDate as unknown as Date);
      if (rejectedDate > rejectedApplicationDate) {
        return {
          eligible: false,
          reason: `Rejected date (${rejectedDate.toFormat(
            'yyyy-MM-dd',
          )}) is within 5 days. Must wait until ${rejectedApplicationDate.toFormat('yyyy-MM-dd')}`,
        };
      }
      return { eligible: true, reason: 'Application rejected more than 5 days ago' };
    }

    if (![IobStatusEnum.APPLICATION_REJECTED, IobStatusEnum.CARD_ISSUED].includes(iobCustomerDetails.status)) {
      const updatedAt = DateTime.fromJSDate(iobCustomerDetails.updatedAt as unknown as Date);
      if (updatedAt > inProgressApplicationDate) {
        return {
          eligible: false,
          reason: `Application updated on ${updatedAt.toFormat(
            'yyyy-MM-dd',
          )} is within 30 days. Must wait until ${inProgressApplicationDate.toFormat('yyyy-MM-dd')}`,
        };
      }
      return { eligible: true, reason: 'Application not progressed for more than 30 days ago' };
    }

    return {
      eligible: false,
      reason: `Application status "${iobCustomerDetails.status}" is not eligible for purge. Eligible statuses: CARD_ISSUED (1+ day), APPLICATION_REJECTED (5+ days), LEAD_EXPIRED/EXPIRED (30+ days)`,
    };
  }
}
