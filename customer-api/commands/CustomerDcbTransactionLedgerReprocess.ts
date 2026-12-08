import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import CustomerDcbSummaryTimeline from 'App/Models/CustomerDcbSummaryTimeline';
import CustomerDcbTransactionLedger from 'App/Models/CustomerDcbTransactionLedger';
import CustomerDcbTransactionLedgerQueueLog from 'App/Models/CustomerDcbTransactionLedgerQueueLog';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbTimeline from 'App/Models/DcbTimeline';
import CustomerDcbTransactionLedgerQueue from 'App/Queues/CustomerDcbTransactionLedgerQueue';
import Utils from 'App/Utils/Utils';
import { DcbSpenseOnboardingEventMapping, DcbTransactionLedgerEvents } from 'Contracts/constants/DcbSpense';
import { DcbQueueStatusEnum, DcbSpenseEventCategoryEnum, DcbSpenseEventNameEnum } from 'Contracts/enums/DcbSpense';
import { CustomerSummaryHistorySourceEnum, SbmTransactionLedgerEvents } from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

export default class CustomerDcbTransactionLedgerReprocess extends BaseCommand {
  public static commandName = 'customer-ledger:dcb-reprocess';

  @flags.number({ description: 'customer Id' })
  public customerId: number;

  @flags.string({ description: 'provide a start date' })
  public from: string;

  @flags.string({ description: 'provide a end date' })
  public to: string;

  @flags.boolean({ description: 'forced reprocess' })
  public force: boolean;

  public static description = 'Reprocess webhooks and generate dcb Ledger';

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

      const customerBatchSize = 1000;

      const [{ count }] = await DcbCustomerDetail.query()
        .pojo<CountType>()
        .count('*')
        .where(DcbCustomerDetail.queryColumn('cardIssued'), true)
        .if(this.customerId, (ifQuery) => {
          ifQuery.where(DcbCustomerDetail.queryColumn('customerId'), this.customerId);
        })
        .if(this.from && this.to, (ifQuery) => {
          ifQuery.whereBetween(DcbCustomerDetail.queryColumn('createdAt'), [startDate, endDate]);
        })
        .if(!this.force, (ifQuery) => {
          ifQuery.where(DcbCustomerDetail.queryColumn('isTransactionLedgerReprocessed'), false);
        });

      if (!count) {
        this.logger.info('No Customers Found!');
        process.exit();
      }

      const customersLoopSize = Math.ceil(count / customerBatchSize);

      for (let customerIndex = 0; customerIndex < customersLoopSize; customerIndex++) {
        const customersList = await DcbCustomerDetail.query()
          .where(DcbCustomerDetail.queryColumn('cardIssued'), true)
          .if(this.customerId, (ifQuery) => {
            ifQuery.where(DcbCustomerDetail.queryColumn('customerId'), this.customerId);
          })
          .if(this.from && this.to, (ifQuery) => {
            ifQuery.whereBetween(DcbCustomerDetail.queryColumn('createdAt'), [startDate, endDate]);
          })
          .if(!this.force, (ifQuery) => {
            ifQuery.where(DcbCustomerDetail.queryColumn('isTransactionLedgerReprocessed'), false);
          })
          .orderBy(DcbCustomerDetail.queryColumn('createdAt'))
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
      // Remove existing transaction ledger, delete related event timeline entries, and reset DCB summary records.
      await this.cleanupCustomerLedgerRecords(customerId);

      const batchSize = 1000;
      const [{ count }] = await DcbTimeline.query()
        .pojo<CountType>()
        .count('*')
        .where(DcbTimeline.queryColumn('customerId'), customerId)
        .andWhere(DcbTimeline.queryColumn('eventCategory'), DcbSpenseEventCategoryEnum.TRANSACTION_LEDGER)
        .andWhere(DcbTimeline.queryColumn('createdAt'), '<=', DateTime.now().minus({ minutes: 5 }).toJSDate());

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const offset = index * batchSize;
        const dcbTimelineList = await DcbTimeline.query()
          .where(DcbTimeline.queryColumn('customerId'), customerId)
          .andWhere(DcbTimeline.queryColumn('eventCategory'), DcbSpenseEventCategoryEnum.TRANSACTION_LEDGER)
          .orderBy(DcbTimeline.queryColumn('createdAt'))
          .andWhere(DcbTimeline.queryColumn('createdAt'), '<=', DateTime.now().minus({ minutes: 5 }).toJSDate())
          .offset(offset)
          .limit(batchSize);

        for (const dcbTimeline of dcbTimelineList) {
          try {
            const queueLog = await CustomerDcbTransactionLedgerQueueLog.findOneBy({
              customerId: dcbTimeline.customerId,
              dcbTimelineId: dcbTimeline.id,
              status: DcbQueueStatusEnum.QUEUED,
            });

            if (DcbSpenseOnboardingEventMapping[dcbTimeline.eventName as DcbSpenseEventNameEnum] && !queueLog) {
              await CustomerDcbTransactionLedgerQueue.send({
                customerId: dcbTimeline.customerId,
                event: dcbTimeline.eventName as DcbSpenseEventNameEnum,
                eventDetails: dcbTimeline.response,
                eventReceivedDate: dcbTimeline.createdAt,
                dcbTimelineId: dcbTimeline.id,
                status: DcbQueueStatusEnum.QUEUED,
              });
            }
          } catch (error) {
            this.logger.error(error);
          }
        }
      }

      await DcbCustomerDetail.query()
        .where(DcbCustomerDetail.queryColumn('customerId'), customerId)
        .update({ isTransactionLedgerReprocessed: true });
    } catch (error) {
      this.logger.error(error);
    }
  }

  private async cleanupCustomerLedgerRecords(customerId: number): Promise<void> {
    if (this.force) {
      await DcbCustomerDetail.query()
        .where(DcbCustomerDetail.queryColumn('customerId'), customerId)
        .update({ isTransactionLedgerReprocessed: false });
    }

    await Promise.all([
      CustomerDcbSummaryTimeline.query()
        .where('customerId', customerId)
        .andWhereIn('event', DcbTransactionLedgerEvents)
        .delete(),
      CustomerDcbSummary.query()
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
        .andWhere(CustomerSummaryHistory.queryColumn('source'), CustomerSummaryHistorySourceEnum.DCB)
        .andWhereIn(CustomerSummaryHistory.queryColumn('event'), SbmTransactionLedgerEvents)
        .delete(),
      CustomerDcbTransactionLedger.query().where('customerId', customerId).delete(),
    ]);
  }
}
