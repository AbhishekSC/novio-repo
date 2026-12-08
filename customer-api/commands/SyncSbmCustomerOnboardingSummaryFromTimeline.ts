import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import SbmCustomerOnboardingSummary from 'App/Models/SbmCustomerOnboardingSummary';
import SbmCustomerOnboardingSummaryQueue from 'App/Queues/SbmCustomerOnboardingSummaryQueue';
import Utils from 'App/Utils/Utils';
import { CustomerOnboardingVkycStatusEnum } from 'Contracts/enums/Customer';
import { CredilioGildStatusEnum, SyncSbmCustomerOnboardingType } from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

type ResponseType = { customerId: number };

export default class SyncSbmCustomerOnboardingSummaryFromTimeline extends BaseCommand {
  public static commandName = 'sync:sbm-customer-onboarding-summary-from-timeline';

  public static description = 'Sync SBM Customer Onboarding Summary from Timeline events';

  @flags.numArray({ description: 'Specific customer ids to process' })
  public customerIds: number[];

  @flags.string({ description: 'provide a start date' })
  public from: string;

  @flags.string({ description: 'provide a end date' })
  public to: string;

  @flags.string({ description: 'provide a sync type' })
  public type: SyncSbmCustomerOnboardingType;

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
    const remark = this.type ?? SyncSbmCustomerOnboardingType.INITIAL_SUMMARY_CREATION;
    for (let index = 0; index < loopSize; index++) {
      const offset = index * batchSize;
      const data = (await this.getData({
        batchSize,
        offset,
        startDate,
        endDate,
      })) as ResponseType[];

      for (const [i, row] of data.entries()) {
        await SbmCustomerOnboardingSummaryQueue.send({ customerId: row.customerId, remark });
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
    if (this.type === SyncSbmCustomerOnboardingType.SBM_CUSTOMER_VKYC_STATUS_REASON_UPDATE) {
      const baseQuery = SbmCustomerOnboardingSummary.query()
        .innerJoin(
          SbmCustomerDetail.table,
          SbmCustomerDetail.queryColumn('customerId'),
          SbmCustomerOnboardingSummary.queryColumn('customerId'),
        )
        .whereIn(SbmCustomerDetail.queryColumn('status'), [
          CredilioGildStatusEnum.KYC_STAGE,
          CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        ])
        .andWhere(SbmCustomerOnboardingSummary.queryColumn('vkycStatus'), CustomerOnboardingVkycStatusEnum.IN_PROGRESS)
        .if(options?.startDate && options?.endDate, (ifQuery) => {
          ifQuery.whereBetween(SbmCustomerOnboardingSummary.queryColumn('updatedAt'), [
            options?.startDate as string,
            options?.endDate as string,
          ]);
        });

      if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
        baseQuery.offset(options.offset).limit(options.batchSize);
      }
      return options && options.countOnly
        ? baseQuery.pojo<CountType>().count(SbmCustomerOnboardingSummary.queryColumn('id'))
        : baseQuery
            .pojo<ResponseType>()
            .select([`${SbmCustomerOnboardingSummary.queryColumn('customerId')} AS customerId`])
            .orderBy(SbmCustomerOnboardingSummary.queryColumn('updatedAt'));
    }

    const baseQuery = SbmCustomerDetail.query()
      .leftJoin(
        SbmCustomerOnboardingSummary.table,
        SbmCustomerOnboardingSummary.queryColumn('customerId'),
        SbmCustomerDetail.queryColumn('customerId'),
      )
      .whereNull(SbmCustomerOnboardingSummary.queryColumn('customerId'))
      .andWhere(SbmCustomerDetail.queryColumn('status'), CredilioGildStatusEnum.KYC_STAGE)
      .if(this.customerIds && this.customerIds.length > 0, (ifQuery) => {
        ifQuery.whereIn(SbmCustomerDetail.queryColumn('customerId'), this.customerIds);
      })
      .if(options?.startDate && options?.endDate, (ifQuery) => {
        ifQuery.whereBetween(SbmCustomerDetail.queryColumn('createdAt'), [
          options?.startDate as string,
          options?.endDate as string,
        ]);
      });

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count(SbmCustomerDetail.queryColumn('id'))
      : baseQuery
          .pojo<ResponseType>()
          .select([`${SbmCustomerDetail.queryColumn('customerId')} AS customerId`])
          .orderBy(SbmCustomerDetail.queryColumn('createdAt'));
  }
}
