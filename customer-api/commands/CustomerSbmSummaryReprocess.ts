import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerSbmSummaryQueueLog from 'App/Models/CustomerSbmSummaryQueueLog';
import CustomerSbmSummaryTimeline from 'App/Models/CustomerSbmSummaryTimeline';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CustomerSbmSummaryQueue from 'App/Queues/CustomerSbmSummaryQueue';
import Utils from 'App/Utils/Utils';
import { SpenseOnboardingEventMapping } from 'Contracts/constants/Spense';
import {
  SbmQueueStatusEnum,
  SpenseEventCategoryEnum,
  SpenseEventNamesEnum,
  CustomerSummaryHistorySourceEnum,
  SbmSummaryEvents,
} from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

export default class CustomerSbmSummaryReprocess extends BaseCommand {
  public static commandName = 'customer-summary:sbm-reprocess';

  @flags.number({ description: 'customer Id' })
  public customerId: number;

  @flags.string({ description: 'provide a start date' })
  public from: string;

  @flags.string({ description: 'provide a end date' })
  public to: string;

  @flags.boolean({ description: 'Card Issued check' })
  public cardIssued: boolean;

  @flags.boolean({ description: 'forced reprocess' })
  public force: boolean;

  public static description = 'Reprocess webhooks and generate sbm summary';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    let startDate = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().minus({ days: 1 }).endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    try {
      if (this.from) {
        startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      }

      if (this.to) {
        endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      }

      const customerBatchSize = 2000;

      const [{ count }] = await SbmCustomerDetail.query()
        .pojo<CountType>()
        .count('*')
        .if(this.customerId, (ifQuery) => {
          ifQuery.where(SbmCustomerDetail.queryColumn('customerId'), this.customerId);
        })
        .if(this.from && this.to, (ifQuery) => {
          ifQuery.whereBetween(SbmCustomerDetail.queryColumn('createdAt'), [startDate, endDate]);
        })
        .if(this.cardIssued, (ifQuery) => {
          ifQuery.where(SbmCustomerDetail.queryColumn('cardIssued'), true);
        })
        .if(!this.force, (ifQuery) => {
          ifQuery.where(SbmCustomerDetail.queryColumn('isSummaryReprocessed'), false);
        });

      if (!count) {
        this.logger.info('No Customers Found!');
        process.exit();
      }

      const customersLoopSize = Math.ceil(count / customerBatchSize);

      for (let customerIndex = 0; customerIndex < customersLoopSize; customerIndex++) {
        const customersList = await SbmCustomerDetail.query()
          .if(this.customerId, (ifQuery) => {
            ifQuery.where(SbmCustomerDetail.queryColumn('customerId'), this.customerId);
          })
          .if(this.from && this.to, (ifQuery) => {
            ifQuery.whereBetween(SbmCustomerDetail.queryColumn('createdAt'), [startDate, endDate]);
          })
          .if(this.cardIssued, (ifQuery) => {
            ifQuery.where(SbmCustomerDetail.queryColumn('cardIssued'), true);
          })
          .if(!this.force, (ifQuery) => {
            ifQuery.where(SbmCustomerDetail.queryColumn('isSummaryReprocessed'), false);
          })
          .orderBy(SbmCustomerDetail.queryColumn('createdAt'))
          .limit(customerBatchSize);

        for (const [entry, customer] of customersList.entries()) {
          const customerId = customer.customerId;
          await this.reprocessCustomerSummary(customerId);
          this.logger.logUpdate(
            `PROGRESS: ${Utils.getProgressBar(customerIndex * customerBatchSize + entry + 1, count)}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(error);
    }
    this.logger.info('PROCESS STOPPED!!!');
  }

  private async reprocessCustomerSummary(customerId: number): Promise<void> {
    try {
      // Remove existing SBM summary before reprocessing
      await this.removeCustomersExistingSummaryRecords(customerId, this.force);

      const batchSize = 5000;
      const [{ count }] = await CustomerSpenseTimeline.query()
        .pojo<CountType>()
        .count('*')
        .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
        .andWhere(CustomerSpenseTimeline.queryColumn('eventCategory'), SpenseEventCategoryEnum.SUMMARY);

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const offset = index * batchSize;
        const customerSpenseTimelineList = await CustomerSpenseTimeline.query()
          .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
          .andWhere(CustomerSpenseTimeline.queryColumn('eventCategory'), SpenseEventCategoryEnum.SUMMARY)
          .orderBy(CustomerSpenseTimeline.queryColumn('eventCreatedAt'))
          .offset(offset)
          .limit(batchSize);

        for (const customerSpenseTimeline of customerSpenseTimelineList) {
          try {
            const queueLog = await CustomerSbmSummaryQueueLog.findOneBy({
              customerId: customerSpenseTimeline.customerId,
              customerSpenseTimelineId: customerSpenseTimeline.id,
              status: SbmQueueStatusEnum.QUEUED,
            });

            if (SpenseOnboardingEventMapping[customerSpenseTimeline.eventName as SpenseEventNamesEnum] && !queueLog) {
              await CustomerSbmSummaryQueue.send({
                customerId: customerSpenseTimeline.customerId,
                event: customerSpenseTimeline.eventName as SpenseEventNamesEnum,
                eventDetails: customerSpenseTimeline.response,
                eventReceivedDate: customerSpenseTimeline.createdAt,
                customerSpenseTimelineId: customerSpenseTimeline.id,
                status: SbmQueueStatusEnum.QUEUED,
              });
            }
          } catch (error) {
            this.logger.error(error);
          }
        }
        await Utils.delay(1000);
      }

      await SbmCustomerDetail.query()
        .where(SbmCustomerDetail.queryColumn('customerId'), customerId)
        .update({ isSummaryReprocessed: true });
    } catch (error) {
      this.logger.error(error);
    }
  }

  private async removeCustomersExistingSummaryRecords(customerId: number, isForced: boolean): Promise<void> {
    if (isForced) {
      await SbmCustomerDetail.query()
        .where(SbmCustomerDetail.queryColumn('customerId'), customerId)
        .update({ isSummaryReprocessed: false });
    }

    await Promise.all([
      CustomerSbmSummary.query().where(CustomerSbmSummary.queryColumn('customerId'), customerId).delete(),
      CustomerSbmSummaryTimeline.query()
        .where(CustomerSbmSummaryTimeline.queryColumn('customerId'), customerId)
        .whereIn(CustomerSbmSummaryTimeline.queryColumn('event'), SbmSummaryEvents)
        .delete(),
      CustomerSummaryHistory.query()
        .where(CustomerSummaryHistory.queryColumn('customerId'), customerId)
        .andWhere(CustomerSummaryHistory.queryColumn('source'), CustomerSummaryHistorySourceEnum.SBM)
        .andWhereIn(CustomerSummaryHistory.queryColumn('event'), SbmSummaryEvents)
        .delete(),
    ]);
  }
}
