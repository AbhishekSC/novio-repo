import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerDcbTransactionLedgerQueueLog from 'App/Models/CustomerDcbTransactionLedgerQueueLog';
import DcbTimeline from 'App/Models/DcbTimeline';
import CustomerDcbTransactionLedgerQueue from 'App/Queues/CustomerDcbTransactionLedgerQueue';
import Utils from 'App/Utils/Utils';
import { DcbSpenseOnboardingEventMapping } from 'Contracts/constants/DcbSpense';
import { DcbQueueStatusEnum, DcbSpenseEventCategoryEnum, DcbSpenseEventNameEnum } from 'Contracts/enums/DcbSpense';
import { CountType } from 'Contracts/types/Core';

export default class CustomerDcbTransactionLedgerGenerate extends BaseCommand {
  public static commandName = 'customer-ledger:dcb-generate';

  public static description = 'Process previous webhooks and generate customer dcb ledger';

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

      const [{ count }] = await DcbTimeline.query()
        .pojo<CountType>()
        .count('*')
        .if(this.customerId, (ifQuery) => {
          ifQuery.where(DcbTimeline.queryColumn('customerId'), this.customerId);
        })
        .andWhere((query) => {
          query
            .where(DcbTimeline.queryColumn('isSummaryProcessed'), false)
            .orWhereNull(DcbTimeline.queryColumn('isSummaryProcessed'));
        })
        .andWhere(DcbTimeline.queryColumn('eventCategory'), DcbSpenseEventCategoryEnum.TRANSACTION_LEDGER);

      if (!count) {
        this.logger.info('No Events Data Found!');
        process.exit();
      }

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const dcbTimelineList = await DcbTimeline.query()
          .if(this.customerId, (ifQuery) => {
            ifQuery.where(DcbTimeline.queryColumn('customerId'), this.customerId);
          })
          .andWhere(DcbTimeline.queryColumn('eventCategory'), DcbSpenseEventCategoryEnum.TRANSACTION_LEDGER)
          .andWhere((query) => {
            query
              .where(DcbTimeline.queryColumn('isSummaryProcessed'), false)
              .orWhereNull(DcbTimeline.queryColumn('isSummaryProcessed'));
          })
          .orderBy(DcbTimeline.queryColumn('createdAt'))
          .limit(batchSize);

        for (const [entry, dcbTimeline] of dcbTimelineList.entries()) {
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
