import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import SpenseWebhookLog from 'App/Models/SpenseWebhookLog';
import { CountType } from 'Contracts/types/Core';
import { SpenseWebhookBodyType } from 'Contracts/types/Spense';
import { DateTime } from 'luxon';
import SpenseCipher from 'App/Libraries/Spense/cipher';
import Utils from 'App/Utils/Utils';
import Customer from 'App/Models/Customer';

type GetDataType = {
  id: number;
  response: SpenseWebhookBodyType | Record<string, unknown>;
};

export default class SpenseWebhookDecryptAndStore extends BaseCommand {
  public static commandName = 'spense:decrypt-and-store';

  public static description = 'Decrypt spense log data and store';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'From Date' })
  public id: string;

  @flags.string({ description: 'From Date' })
  public from: string;

  @flags.string({ description: 'To Date' })
  public to: string;

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 1000;

    let startDate = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().minus({ days: 1 }).endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const [{ count }] = (await this.getData(startDate, endDate, { countOnly: true })) as CountType[];

    if (!count) {
      this.logger.info('No Records Found!');
      process.exit();
    }
    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const offset = i * batchSize;
      const data = (await this.getData(startDate, endDate, { offset, batchSize })) as GetDataType[];

      for (const [index, log] of data.entries()) {
        try {
          const decryptedResponse = SpenseCipher.decryptAES(log.response?.encrypted as string);

          let customer;
          if (decryptedResponse?.context?.attributes?.customerId) {
            customer = await Customer.findOneBy({ code: decryptedResponse?.context?.attributes?.customerId });
          }
          await SpenseWebhookLog.updateOneBy(
            { id: log.id },
            { customerId: customer?.id, decryptedResponse: decryptedResponse },
          );
        } catch (error) {
          this.logger.logError(`Error while decrypting: [${log.id}]`);
        }
        this.logger.logUpdate(`RETRY PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, count)}`);
      }
    }
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }

  public async getData(
    fromDate: string,
    toDate: string,
    options?: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<CountType[] | GetDataType[]> {
    const baseQuery = SpenseWebhookLog.query().andWhereRaw(
      `${SpenseWebhookLog.queryColumn('decryptedResponse')} IS NULL`,
    );

    if (this.id) {
      baseQuery.where('id', this.id);
    } else {
      baseQuery.andWhereBetween(SpenseWebhookLog.queryColumn('createdAt'), [fromDate, toDate]);
    }

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.limit(options.batchSize);
    }
    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .pojo<GetDataType>()
          .select([
            `${SpenseWebhookLog.queryColumn('id')} as id`,
            `${SpenseWebhookLog.queryColumn('response')} as response`,
          ])
          .orderBy(SpenseWebhookLog.queryColumn('createdAt'), 'desc');
  }
}
