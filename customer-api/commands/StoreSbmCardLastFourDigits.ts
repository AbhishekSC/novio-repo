import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import Utils from 'App/Utils/Utils';
import { SpenseWebhookNameEnum } from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import { SpenseDecryptedDataType } from 'Contracts/types/Spense';
import { DateTime } from 'luxon';

type ResponseType = { customerId: number; response: SpenseDecryptedDataType };

export default class StoreSbmCardLastFourDigits extends BaseCommand {
  public static commandName = 'store:sbm-card-last-four-digits';

  public static description =
    'Store card last four digits from CustomerSpenseTimeline events with BANKING_CREDIT_CARD_MASKED_CARD_NUMBER';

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

      for (const { customerId, response } of data) {
        const eventData = response?.event?.data as Record<string, unknown>;
        const maskedCardId = eventData?.masked_card_id;
        if (maskedCardId && (typeof maskedCardId === 'string' || typeof maskedCardId === 'number')) {
          const maskedCardIdStr = String(maskedCardId);
          if (maskedCardIdStr.length >= 4) {
            const cardLastFourDigits = maskedCardIdStr.slice(-4);
            await CustomerSbmSummary.updateOneBy(
              { customerId },
              {
                cardLastFourDigits,
              },
            );
          }
        }
      }

      this.logger.logUpdate(Utils.getProgressBar(index * batchSize + 1, count));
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
    const baseQuery = SbmCustomerDetail.query({ connection: 'pg_read' })
      .leftJoin(
        CustomerSbmSummary.table,
        SbmCustomerDetail.queryColumn('customerId'),
        CustomerSbmSummary.queryColumn('customerId'),
      )
      .leftJoin(
        CustomerSpenseTimeline.table,
        SbmCustomerDetail.queryColumn('customerId'),
        CustomerSpenseTimeline.queryColumn('customerId'),
      )
      .where(SbmCustomerDetail.queryColumn('cardIssued'), true)
      .andWhereNull(CustomerSbmSummary.queryColumn('cardLastFourDigits'))
      .whereIn(CustomerSpenseTimeline.queryColumn('eventName'), [
        SpenseWebhookNameEnum.BANKING_CREDIT_CARD_MASKED_CARD_NUMBER,
        SpenseWebhookNameEnum.BANKING_CREDIT_CARD_MIGRATION_MASKED_CARD_NUMBER,
      ])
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
          .select([
            `${SbmCustomerDetail.queryColumn('customerId')} AS customerId`,
            `${CustomerSpenseTimeline.queryColumn('response')}`,
          ]);
  }
}
