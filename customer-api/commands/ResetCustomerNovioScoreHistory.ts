import { BaseCommand } from '@adonisjs/core/build/standalone';
import CustomerNovioScoreHistory from 'App/Models/CustomerNovioScoreHistory';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

type GetDataType = {
  id: number;
};
export default class ResetCustomerNovioScoreHistory extends BaseCommand {
  public static commandName = 'novio-score:reset-history';

  public static description = 'Resets customer novio score history data';

  public static settings = {
    loadApp: true,
    stayAlive: true,
  };

  public async run(): Promise<void> {
    const batchSize = 100;
    const [{ count: totalCount }] = (await this.getData({ countOnly: true })) as CountType[];

    if (!totalCount) {
      this.logger.info('No customer credit score history data found to reset.');
      process.exit();
    }
    this.logger.info(`Total records to process: ${totalCount}`);

    const totalBatches = Math.ceil(totalCount / batchSize);

    for (let i = 0; i < totalBatches; i++) {
      const records = (await this.getData({
        batchSize,
      })) as GetDataType[];

      const ids = records.map((record) => record.id as number);
      await CustomerNovioScoreHistory.query().whereIn('id', ids).update({ isActive: false });

      this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + 1, totalCount)}`);
    }
    this.logger.info('PROCESS COMPLETED');
    process.exit();
  }

  public async getData(options: { countOnly?: boolean; batchSize?: number }): Promise<GetDataType[] | CountType[]> {
    const baseQuery = CustomerNovioScoreHistory.query()
      .where({ isActive: true })
      .andWhereRaw(`${CustomerNovioScoreHistory.columnName('createdAt')} <= NOW() - INTERVAL '6 months'`);

    if (options.batchSize && !options.countOnly) {
      baseQuery.limit(options.batchSize);
    }
    return options?.countOnly ? baseQuery.pojo<CountType>().count('*') : baseQuery.select(['id']).pojo<GetDataType>();
  }
}
