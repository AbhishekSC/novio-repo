import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerSbmTransactionLedgerQueueLog from 'App/Models/CustomerSbmTransactionLedgerQueueLog';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import CustomerSbmTransactionLedgerQueue from 'App/Queues/CustomerSbmTransactionLedgerQueue';
import Utils from 'App/Utils/Utils';
import { SpenseOnboardingEventMapping } from 'Contracts/constants/Spense';
import { SbmQueueStatusEnum, SpenseEventCategoryEnum, SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

export default class CustomerSbmTransactionLedgerGenerate extends BaseCommand {
  public static commandName = 'customer-ledger:sbm-generate';

  public static description = 'Process previous webhooks and generate customer sbm ledger';

  @flags.number({ description: 'customer Id' })
  public customerId: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    try {
      this.logger.info('PROCESS STARTED!!!');

      const batchSize = 1000;

      const [{ count }] = await CustomerSpenseTimeline.query()
        .pojo<CountType>()
        .count('*')
        .if(this.customerId, (ifQuery) => {
          ifQuery.where(CustomerSpenseTimeline.queryColumn('customerId'), this.customerId);
        })
        .andWhere(CustomerSpenseTimeline.queryColumn('isSummaryProcessed'), false)
        .andWhere(CustomerSpenseTimeline.queryColumn('eventCategory'), SpenseEventCategoryEnum.TRANSACTION_LEDGER)
        .andWhere(
          CustomerSpenseTimeline.queryColumn('eventCreatedAt'),
          '<=',
          DateTime.now().minus({ minutes: 5 }).toJSDate(),
        );
      if (!count) {
        this.logger.info('No Events Data Found!');
        process.exit();
      }

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const customerSpenseTimelineList = await CustomerSpenseTimeline.query()
          .if(this.customerId, (ifQuery) => {
            ifQuery.where(CustomerSpenseTimeline.queryColumn('customerId'), this.customerId);
          })
          .andWhere(CustomerSpenseTimeline.queryColumn('eventCategory'), SpenseEventCategoryEnum.TRANSACTION_LEDGER)
          .andWhere(CustomerSpenseTimeline.queryColumn('isSummaryProcessed'), false)
          .andWhere(
            CustomerSpenseTimeline.queryColumn('eventCreatedAt'),
            '<=',
            DateTime.now().minus({ minutes: 5 }).toJSDate(),
          )
          .orderBy(CustomerSpenseTimeline.queryColumn('eventCreatedAt'))
          .limit(batchSize);

        for (const [entry, customerSpenseTimeline] of customerSpenseTimelineList.entries()) {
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
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        }
      }
      await Utils.delay(1000);
    } catch (error) {
      this.logger.error(error);
    }

    this.logger.info('PROCESS STOPPED!!!');
  }
}
