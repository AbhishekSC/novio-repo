import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerDcbSummaryQueueLog from 'App/Models/CustomerDcbSummaryQueueLog';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbTimeline from 'App/Models/DcbTimeline';
import CustomerDcbSummaryQueue from 'App/Queues/CustomerDcbSummaryQueue';
import Utils from 'App/Utils/Utils';
import { DcbSpenseOnboardingEventMapping } from 'Contracts/constants/DcbSpense';
import { DcbQueueStatusEnum, DcbSpenseEventCategoryEnum, DcbSpenseEventNameEnum } from 'Contracts/enums/DcbSpense';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

export default class CustomerDcbSummaryGenerate extends BaseCommand {
  public static commandName = 'customer-summary:dcb-generate';

  public static description = 'Process previous webhooks and generate customer dcb summary';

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

      const [{ count }] = await DcbTimeline.query()
        .pojo<CountType>()
        .count('*')
        .if(this.customerId, (ifQuery) => {
          ifQuery.where(DcbTimeline.queryColumn('customerId'), this.customerId);
        })
        .if(this.cardIssued, (ifQuery) => {
          ifQuery
            .leftJoin(
              DcbCustomerDetail.table,
              DcbCustomerDetail.queryColumn('customerId'),
              DcbTimeline.queryColumn('customerId'),
            )
            .where(DcbCustomerDetail.queryColumn('cardIssued'), true);
        })
        .andWhere(DcbTimeline.queryColumn('eventCategory'), DcbSpenseEventCategoryEnum.SUMMARY)
        .andWhere((query) => {
          query
            .where(DcbTimeline.queryColumn('isSummaryProcessed'), false)
            .orWhereNull(DcbTimeline.queryColumn('isSummaryProcessed'));
        });

      if (!count) {
        this.logger.info('No Events Data Found!');
        process.exit();
      }

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const offset = index * batchSize;
        const dcbTimelineList = await DcbTimeline.query()
          .pojo<{
            id: number;
            customerId: number;
            eventName: string;
            response: Record<string, unknown>;
            createdAt: DateTime;
          }>()
          .select([
            `${DcbTimeline.queryColumn('id')} AS id`,
            `${DcbTimeline.queryColumn('customerId')} AS customerId`,
            `${DcbTimeline.queryColumn('eventName')} AS eventName`,
            `${DcbTimeline.queryColumn('response')} AS response`,
            `${DcbTimeline.queryColumn('createdAt')} AS createdAt`,
          ])
          .if(this.customerId, (ifQuery) => {
            ifQuery.where(DcbTimeline.queryColumn('customerId'), this.customerId);
          })
          .if(this.cardIssued, (ifQuery) => {
            ifQuery
              .leftJoin(
                DcbCustomerDetail.table,
                DcbCustomerDetail.queryColumn('customerId'),
                DcbTimeline.queryColumn('customerId'),
              )
              .where(DcbCustomerDetail.queryColumn('cardIssued'), true);
          })
          .andWhere(DcbTimeline.queryColumn('eventCategory'), DcbSpenseEventCategoryEnum.SUMMARY)
          .andWhere((query) => {
            query
              .where(DcbTimeline.queryColumn('isSummaryProcessed'), false)
              .orWhereNull(DcbTimeline.queryColumn('isSummaryProcessed'));
          })
          .orderBy(DcbTimeline.queryColumn('createdAt'))
          .offset(offset)
          .limit(batchSize);

        for (const [entry, dcbTimeline] of dcbTimelineList.entries()) {
          try {
            const queueLog = await CustomerDcbSummaryQueueLog.findOneBy({
              customerId: dcbTimeline.customerId,
              dcbTimelineId: dcbTimeline.id,
              status: DcbQueueStatusEnum.QUEUED,
            });

            if (DcbSpenseOnboardingEventMapping[dcbTimeline.eventName as DcbSpenseEventNameEnum] && !queueLog) {
              await CustomerDcbSummaryQueue.send({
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
