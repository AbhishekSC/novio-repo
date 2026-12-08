import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerSbmSummaryQueueLog from 'App/Models/CustomerSbmSummaryQueueLog';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CustomerSbmSummaryQueue from 'App/Queues/CustomerSbmSummaryQueue';
import Utils from 'App/Utils/Utils';
import { SpenseOnboardingEventMapping } from 'Contracts/constants/Spense';
import { SbmQueueStatusEnum, SpenseEventCategoryEnum, SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

export default class CustomerSummarySbmGenerate extends BaseCommand {
  public static commandName = 'customer-summary:sbm-generate';

  public static description = 'Process previous webhooks and generate customer sbm summary';

  @flags.number({ description: 'customer Id' })
  public customerId: number;

  @flags.boolean({ description: 'Card Issued check' })
  public cardIssued: boolean;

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
        .if(this.cardIssued, (ifQuery) => {
          ifQuery
            .leftJoin(
              SbmCustomerDetail.table,
              SbmCustomerDetail.queryColumn('customerId'),
              CustomerSpenseTimeline.queryColumn('customerId'),
            )
            .where(SbmCustomerDetail.queryColumn('cardIssued'), true);
        })
        .andWhere(CustomerSpenseTimeline.queryColumn('eventCategory'), SpenseEventCategoryEnum.SUMMARY)
        .andWhere(CustomerSpenseTimeline.queryColumn('isSummaryProcessed'), false);

      if (!count) {
        this.logger.info('No Events Data Found!');
        process.exit();
      }

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const customerSpenseTimelineList = await CustomerSpenseTimeline.query()
          .pojo<{
            id: number;
            customerId: number;
            eventName: string;
            response: Record<string, unknown>;
            createdAt: DateTime;
          }>()
          .select([
            `${CustomerSpenseTimeline.queryColumn('id')} AS id`,
            `${CustomerSpenseTimeline.queryColumn('customerId')} AS customerId`,
            `${CustomerSpenseTimeline.queryColumn('eventName')} AS eventName`,
            `${CustomerSpenseTimeline.queryColumn('response')} AS response`,
            `${CustomerSpenseTimeline.queryColumn('createdAt')} AS createdAt`,
          ])
          .if(this.customerId, (ifQuery) => {
            ifQuery.where(CustomerSpenseTimeline.queryColumn('customerId'), this.customerId);
          })
          .if(this.cardIssued, (ifQuery) => {
            ifQuery
              .leftJoin(
                SbmCustomerDetail.table,
                SbmCustomerDetail.queryColumn('customerId'),
                CustomerSpenseTimeline.queryColumn('customerId'),
              )
              .where(SbmCustomerDetail.queryColumn('cardIssued'), true);
          })
          .andWhere(CustomerSpenseTimeline.queryColumn('eventCategory'), SpenseEventCategoryEnum.SUMMARY)
          .andWhere(CustomerSpenseTimeline.queryColumn('isSummaryProcessed'), false)
          .orderBy(CustomerSpenseTimeline.queryColumn('eventCreatedAt'))
          .limit(batchSize);

        for (const [entry, customerSpenseTimeline] of customerSpenseTimelineList.entries()) {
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
