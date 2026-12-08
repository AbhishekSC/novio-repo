import { BaseCommand } from '@adonisjs/core/build/standalone';
import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';
import Utils from 'App/Utils/Utils';
import { NovioScorePlanStatusEnum } from 'Contracts/enums/NovioScore';
import { CountType } from 'Contracts/types/Core';

type GetDataType = {
  id: number;
};

export default class UpdateCustomerNovioScoreExpiryStatus extends BaseCommand {
  public static commandName = 'novio-score:update-status';

  public static description = 'Update customer novio score plan expiry and status';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('Starting credit score plan expiry update...');

    const [{ count }] = (await this.getData({ countOnly: true })) as CountType[];
    if (!count) {
      this.logger.info('No active credit score plans found to update');
      process.exit(0);
    }

    this.logger.info(`Total active credit score plans to process: ${count}`);
    const batchSize = 100;

    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const plansData = (await this.getData({ batchSize })) as GetDataType[];

      const creditScorePlanIdsToUpdate = plansData.map((data) => data.id);

      try {
        await CustomerNovioScorePlan.query()
          .update({ status: NovioScorePlanStatusEnum.EXPIRED })
          .whereIn('id', creditScorePlanIdsToUpdate);
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + 1, count)}`);
      } catch (error) {
        this.logger.error(`Error updating credit score plans in batch ${i + 1}: ${error.message}`);
      }
    }
    this.logger.success('Credit score plan expiry update completed.');
    process.exit(0);
  }

  private async getData(options?: {
    batchSize?: number;
    countOnly?: boolean;
  }): Promise<CountType[] | { id: number }[]> {
    const query = CustomerNovioScorePlan.query()
      .where('status', NovioScorePlanStatusEnum.ACTIVE)
      .whereRaw(`${CustomerNovioScorePlan.queryColumn('endDate')} < NOW()`);

    if (options?.batchSize && !options?.countOnly) {
      query.limit(options.batchSize);
    }
    return options?.countOnly
      ? query.pojo<CountType>().count('*')
      : query
          .pojo<{ id: number }>()
          .select([`${CustomerNovioScorePlan.queryColumn('id')}`])
          .orderBy(CustomerNovioScorePlan.queryColumn('createdAt'), 'desc');
  }
}
