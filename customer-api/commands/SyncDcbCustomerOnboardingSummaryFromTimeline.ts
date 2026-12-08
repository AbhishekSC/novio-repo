import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbCustomerOnboardingSummary from 'App/Models/DcbCustomerOnboardingSummary';
import DcbCustomerOnboardingSummaryQueue from 'App/Queues/DcbCustomerOnboardingSummaryQueue';
import Utils from 'App/Utils/Utils';
import { DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

type ResponseType = { customerId: number };

export default class SyncDcbCustomerOnboardingSummaryFromTimeline extends BaseCommand {
  public static commandName = 'sync:dcb-customer-onboarding-summary-from-timeline';

  public static description = 'Sync DCB Customer Onboarding Summary from Timeline events';

  @flags.numArray({ description: 'Specific customer ids to process' })
  public customerIds: number[];

  @flags.string({ description: 'provide a start date' })
  public from: string;

  @flags.string({ description: 'provide a end date' })
  public to: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED');

    const batchSize = 1000;

    let startDate;
    let endDate;

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const [{ count }] = (await this.getData({ countOnly: true, startDate, endDate })) as CountType[];

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const offset = index * batchSize;
      const data = (await this.getData({
        batchSize,
        offset,
        startDate,
        endDate,
      })) as ResponseType[];

      for (const [i, row] of data.entries()) {
        await DcbCustomerOnboardingSummaryQueue.send(row.customerId);
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + i + 1, count)}`);
      }
    }

    this.logger.info('PROCESS COMPLETED!!!');
  }

  public async getData(options?: {
    batchSize?: number;
    offset?: number;
    countOnly?: boolean;
    startDate?: string;
    endDate?: string;
  }): Promise<CountType[] | ResponseType[]> {
    const baseQuery = DcbCustomerDetail.query()
      .leftJoin(
        DcbCustomerOnboardingSummary.table,
        DcbCustomerOnboardingSummary.queryColumn('customerId'),
        DcbCustomerDetail.queryColumn('customerId'),
      )
      .whereNull(DcbCustomerOnboardingSummary.queryColumn('customerId'))
      .andWhere(DcbCustomerDetail.queryColumn('status'), DcbCustomerStatusEnum.KYC_STAGE)
      .if(this.customerIds && this.customerIds.length > 0, (ifQuery) => {
        ifQuery.whereIn(DcbCustomerDetail.queryColumn('customerId'), this.customerIds);
      })
      .if(options?.startDate && options?.endDate, (ifQuery) => {
        ifQuery.whereBetween(DcbCustomerDetail.queryColumn('createdAt'), [
          options?.startDate as string,
          options?.endDate as string,
        ]);
      });

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count(DcbCustomerDetail.queryColumn('id'))
      : baseQuery
          .pojo<ResponseType>()
          .select([`${DcbCustomerDetail.queryColumn('customerId')} AS customerId`])
          .orderBy(DcbCustomerDetail.queryColumn('createdAt'));
  }
}
