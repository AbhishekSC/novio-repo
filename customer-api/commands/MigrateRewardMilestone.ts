import { BaseCommand } from '@adonisjs/core/build/standalone';
import Database from '@ioc:Adonis/Lucid/Database';
import Customer from 'App/Models/Customer';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import RewardMilestone, { RewardMilestoneTierEnum } from 'App/Models/RewardMilestone';
import RewardMilestoneService from 'App/Services/RewardMilestoneService';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

type CustomerIdType = {
  customerId: number;
};

export default class MigrateRewardMilestone extends BaseCommand {
  public static commandName = 'migrate:reward-milestones';

  public static description = `Migrate existing card issued customer's reward milestone`;

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const batchSize = 500;
    const [{ count: totalCount }] = (await this.getData({ countOnly: true })) as CountType[];
    const totalBatches = Math.ceil(totalCount / batchSize);
    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const customerData = (await this.getData({ offset, batchSize })) as CustomerIdType[];
      for (const [index, data] of customerData.entries()) {
        try {
          const customer = await Customer.find(data.customerId);
          if (!customer) {
            throw new Error('Customer not found');
          }
          const { isEligible, threshold } = await RewardMilestoneService.isCustomerEligibleForMilestone(customer);
          if (isEligible) {
            await RewardMilestoneService.createMilestone(customer.id, RewardMilestoneTierEnum.TIER_1, threshold);
          }
        } catch (err) {
          this.logger.error(`Customer ${data.customerId} migration failed:`);
        }
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
      }
    }
    this.logger.info('Migrate Reward Milestone process completed');
    this.logger.info('PROCESS COMPLETED!!!');
  }

  public async getData(
    options: Partial<{ offset: number; batchSize: number; countOnly?: boolean }>,
  ): Promise<CustomerIdType[] | CountType[]> {
    const baseQuery = CustomerSbmSummary.query()
      .leftJoin(
        RewardMilestone.table,
        RewardMilestone.queryColumn('customerId'),
        CustomerSbmSummary.queryColumn('customerId'),
      )
      .whereNull(RewardMilestone.queryColumn('id'))
      .andWhereNotNull(CustomerSbmSummary.queryColumn('threshold'))
      .andWhereNotNull(CustomerSbmSummary.queryColumn('cardIssuedDate'));

    if (options && options.offset !== undefined && options.batchSize && !options.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }
    return options && options.countOnly
      ? baseQuery.pojo<CountType>().countDistinct(CustomerSbmSummary.queryColumn('customerId'))
      : baseQuery
          .pojo<CustomerIdType>()
          .select([Database.raw(`DISTINCT(${CustomerSbmSummary.queryColumn('customerId')}) as "customerId"`)]);
  }
}
