import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerSbmSummaryTimeline from 'App/Models/CustomerSbmSummaryTimeline';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';
import CustomerSbmTransactionLedgerQueueLog from 'App/Models/CustomerSbmTransactionLedgerQueueLog';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CustomerSbmTransactionLedgerQueue from 'App/Queues/CustomerSbmTransactionLedgerQueue';
import Utils from 'App/Utils/Utils';
import { SpenseOnboardingEventMapping } from 'Contracts/constants/Spense';
import {
  CustomerSummaryHistorySourceEnum,
  SbmQueueStatusEnum,
  SbmTransactionLedgerEvents,
  SpenseEventCategoryEnum,
  SpenseEventNamesEnum,
} from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

export default class CustomerSbmTransactionLedgerReprocess extends BaseCommand {
  public static commandName = 'customer-ledger:sbm-reprocess';

  @flags.numArray({ description: 'customer Id' })
  public customerIds: number[];

  @flags.string({ description: 'provide a start date' })
  public from: string;

  @flags.string({ description: 'provide a end date' })
  public to: string;

  @flags.boolean({ description: 'forced reprocess' })
  public force: boolean;

  public static description = 'Reprocess webhooks and generate sbm Ledger';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    let startDate = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().minus({ days: 1 }).endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let customerIds: number[] = [];

    try {
      if (this.customerIds) {
        customerIds = this.customerIds.filter((id) => !Number.isNaN(id));
      }

      if (this.from) {
        startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      }

      if (this.to) {
        endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      }

      const customerBatchSize = 1000;

      const [{ count }] = await SbmCustomerDetail.query()
        .pojo<CountType>()
        .count('*')
        .where(SbmCustomerDetail.queryColumn('cardIssued'), true)
        .if(customerIds.length > 0, (ifQuery) => {
          ifQuery.whereIn(SbmCustomerDetail.queryColumn('customerId'), customerIds);
        })
        .if(this.from && this.to, (ifQuery) => {
          ifQuery.whereBetween(SbmCustomerDetail.queryColumn('createdAt'), [startDate, endDate]);
        })
        .if(!this.force, (ifQuery) => {
          ifQuery.where(SbmCustomerDetail.queryColumn('isTransactionLedgerReprocessed'), false);
        });

      if (!count) {
        this.logger.info('No Customers Found!');
        process.exit();
      }

      const customersLoopSize = Math.ceil(count / customerBatchSize);

      for (let customerIndex = 0; customerIndex < customersLoopSize; customerIndex++) {
        const customersList = await SbmCustomerDetail.query()
          .where(SbmCustomerDetail.queryColumn('cardIssued'), true)
          .if(customerIds.length > 0, (ifQuery) => {
            ifQuery.whereIn(SbmCustomerDetail.queryColumn('customerId'), customerIds);
          })
          .if(this.from && this.to, (ifQuery) => {
            ifQuery.whereBetween(SbmCustomerDetail.queryColumn('createdAt'), [startDate, endDate]);
          })
          .if(!this.force, (ifQuery) => {
            ifQuery.where(SbmCustomerDetail.queryColumn('isTransactionLedgerReprocessed'), false);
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
      // Remove existing transaction ledger, delete related event timeline entries, and reset SBM summary records.
      await this.cleanupCustomerLedgerRecords(customerId);

      const batchSize = 1000;
      const [{ count }] = await CustomerSpenseTimeline.query()
        .pojo<CountType>()
        .count('*')
        .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
        .andWhere(CustomerSpenseTimeline.queryColumn('eventCategory'), SpenseEventCategoryEnum.TRANSACTION_LEDGER)
        .andWhere(
          CustomerSpenseTimeline.queryColumn('eventCreatedAt'),
          '<=',
          DateTime.now().minus({ minutes: 5 }).toJSDate(),
        );

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const offset = index * batchSize;
        const customerSpenseTimelineList = await CustomerSpenseTimeline.query()
          .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
          .andWhere(CustomerSpenseTimeline.queryColumn('eventCategory'), SpenseEventCategoryEnum.TRANSACTION_LEDGER)
          .orderBy(CustomerSpenseTimeline.queryColumn('eventCreatedAt'))
          .andWhere(
            CustomerSpenseTimeline.queryColumn('eventCreatedAt'),
            '<=',
            DateTime.now().minus({ minutes: 5 }).toJSDate(),
          )
          .offset(offset)
          .limit(batchSize);

        for (const customerSpenseTimeline of customerSpenseTimelineList) {
          try {
            const queueLog = await CustomerSbmTransactionLedgerQueueLog.findOneBy({
              customerId: customerSpenseTimeline.customerId,
              customerSpenseTimelineId: customerSpenseTimeline.id,
              status: SbmQueueStatusEnum.QUEUED,
            });

            if (SpenseOnboardingEventMapping[customerSpenseTimeline.eventName as SpenseEventNamesEnum] && !queueLog) {
              await CustomerSbmTransactionLedgerQueue.send({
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
      }

      await SbmCustomerDetail.query()
        .where(SbmCustomerDetail.queryColumn('customerId'), customerId)
        .update({ isTransactionLedgerReprocessed: true });
    } catch (error) {
      this.logger.error(error);
    }
  }

  private async cleanupCustomerLedgerRecords(customerId: number): Promise<void> {
    if (this.force) {
      await SbmCustomerDetail.query()
        .where(SbmCustomerDetail.queryColumn('customerId'), customerId)
        .update({ isTransactionLedgerReprocessed: false });
    }

    await Promise.all([
      CustomerSbmSummaryTimeline.query()
        .where(CustomerSbmSummaryTimeline.queryColumn('customerId'), customerId)
        .whereIn(CustomerSbmSummaryTimeline.queryColumn('event'), SbmTransactionLedgerEvents)
        .delete(),
      CustomerSbmSummary.query()
        .update({
          cardUtilization: null,
          threshold: null,
          totalUtilized: null,
          totalUtilization: null,
          availableLimit: null,
          physicalCardEligible: null,
          physicalCardActivated: null,
          creditLimit: null,
        })
        .where('customerId', customerId),
      CustomerSummaryHistory.query()
        .where(CustomerSummaryHistory.queryColumn('customerId'), customerId)
        .andWhere(CustomerSummaryHistory.queryColumn('source'), CustomerSummaryHistorySourceEnum.SBM)
        .andWhereIn(CustomerSummaryHistory.queryColumn('event'), SbmTransactionLedgerEvents)
        .delete(),
      CustomerSbmTransactionLedger.query().where('customerId', customerId).delete(),
    ]);
  }
}
