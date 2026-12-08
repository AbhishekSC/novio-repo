import { BaseCommand } from '@adonisjs/core/build/standalone';
import { flags } from '@adonisjs/ace';
import MilestoneResetQueue from 'App/Queues/MilestoneResetQueue';
import { CountType } from 'Contracts/types/Core';
import Utils from 'App/Utils/Utils';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';

type CustomerIdType = {
  customerId: number;
};

export default class extends BaseCommand {
  public static commandName = 'reward:reset-milestones';

  public static description = 'Reset or create monthly reward milestones based on the previous month’s performance';

  @flags.number({ description: 'Batch size to process at once' })
  public batchSize: number;

  @flags.number({ description: 'Customer Id' })
  public customerid: number;

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    this.logger.info('Starting milestone reset process…');

    const batchSize = this.batchSize ?? 500;
    const [{ count: totalCount }] = (await this.getData({ countOnly: true }, this.customerid)) as CountType[];
    const totalBatches = Math.ceil(totalCount / batchSize);

    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const customerData = (await this.getData({ offset, batchSize }, this.customerid)) as CustomerIdType[];
      for (const [index, data] of customerData.entries()) {
        try {
          await MilestoneResetQueue.send(data.customerId);
        } catch (error) {
          this.logger.error(`Customer ${data.customerId} reset failed: ${error}`);
        }
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
      }
    }
    this.logger.info('Milestone reset process complete');
  }

  public async getData(
    options: Partial<{ offset: number; batchSize: number; countOnly?: boolean }>,
    customerId?: number,
  ): Promise<CustomerIdType[] | CountType[]> {
    const baseQuery = CustomerSbmSummary.query()
      .if(customerId, (ifQuery) => {
        ifQuery.where(CustomerSbmSummary.queryColumn('customerId'), customerId as number);
      })
      .whereNotNull(CustomerSbmSummary.queryColumn('cardIssuedDate'))
      .andWhereNotNull(CustomerSbmSummary.queryColumn('threshold'));

    if (options && options.offset !== undefined && options.batchSize && !options.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }
    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery.pojo<CustomerIdType>().select([`${CustomerSbmSummary.queryColumn('customerId')} as customerId`]);
  }
}
