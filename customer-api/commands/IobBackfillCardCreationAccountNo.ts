import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

export default class IobBackfillCardCreationAccountNo extends BaseCommand {
  public static commandName = 'iob:backfill-card-creation-account-no';

  public static description = 'Backfill card_creation_account_no from meta.isgCardCreationAccountNo';

  @flags.number({ description: 'Process only a specific IOB customer detail id' })
  public iobCustomerDetailId: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('IOB Backfill Card Creation Account No - STARTED');

    const columnName = IobCustomerDetail.columnName('cardCreationAccountNo');

    const baseQuery = IobCustomerDetail.query()
      .whereRaw(`meta->>'isgCardCreationAccountNo' IS NOT NULL`)
      .whereNull(columnName);

    if (this.iobCustomerDetailId) {
      baseQuery.where('id', this.iobCustomerDetailId);
    }

    const [{ count }] = await baseQuery.clone().pojo<CountType>().count('*');

    this.logger.info(`Total records to process: ${count}`);

    if (count === 0) {
      this.logger.info('No records to process');
      return;
    }

    const batchSize = 1000;
    const loopSize = Math.ceil(count / batchSize);
    let processedCount = 0;

    for (let index = 0; index < loopSize; index++) {
      const records = await baseQuery
        .clone()
        .pojo<{ id: number; meta: Record<string, string> }>()
        .select('id', 'meta')
        .limit(batchSize);

      for (const [entry, record] of records.entries()) {
        try {
          await IobCustomerDetail.query()
            .where('id', record.id)
            .update({ [columnName]: record.meta['isgCardCreationAccountNo'] });

          processedCount++;
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        } catch (error) {
          this.logger.warning(`Failed for id=${record.id}: ${Utils.collectionToString(error)}`);
        }
      }
    }

    this.logger.logUpdatePersist();
    this.logger.info(`IOB Backfill Card Creation Account No - DONE. Processed: ${processedCount}/${count}`);
  }
}
