import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import Database from '@ioc:Adonis/Lucid/Database';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';

export type CustomerValuePackInfo = {
  totalAmount: number;
  numberOfPacks: number;
};
export default class ClevertapPurchaseValuePack extends BaseCommand {
  public static commandName = 'clevertap:value-pack-purchased';

  public static description = 'Total count of value packs purchased by customer(s) in a day';

  public static settings = {
    loadApp: true,
  };

  @flags.number({ description: 'Manually change the batch size of the log entries' })
  public batchSize: string;

  @flags.string({ description: 'From Date :: where Customer purchased Value Pack' })
  public from: string;

  @flags.string({ description: 'To Date :: where Customer purchased Value Pack' })
  public to: string;

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = Number(this.batchSize ?? 100);

    let startDate = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().minus({ days: 1 }).endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const count = await Database.rawQuery(
      `select count(*) from (select customer_id, sum(price) total_amount, count(value_pack_id) no_of_value_pack from tbl_customer_value_packs where created_at between '${startDate}' and '${endDate}' group by customer_id) customer_count;`,
    );

    const loopSize = Math.ceil(count.rows[0].count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const data = await CustomerValuePack.query()
        .pojo<{ customerId: number; totalAmount: number; noOfValuePack: number }>()
        .select('customer_id AS customerId')
        .sum('price AS totalAmount')
        .count('value_pack_id AS noOfValuePack')
        .whereBetween('createdAt', [startDate, endDate])
        .groupBy('customer_id')
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, item] of data.entries()) {
        await CleverTapQueue.send({
          customerId: item.customerId,
          numberOfValuePackPurchased: item.noOfValuePack,
          totalAmountOfValuePackPurchased: item.totalAmount,
          step: CleverTapEventEnum.CT_PURCHASED_VALUE_PACKS,
        });

        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count.rows[0].count)}`);
      }
    }

    this.logger.info('PROCESS COMPLETED');
  }
}
