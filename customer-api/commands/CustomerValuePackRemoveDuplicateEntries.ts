import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Database from '@ioc:Adonis/Lucid/Database';

import CustomerValuePack from 'App/Models/CustomerValuePack';
import _ from 'lodash';
import { DateTime } from 'luxon';

export default class CustomerValuePackRemoveDuplicateEntries extends BaseCommand {
  public static commandName = 'value-pack:remove-duplicate-entries';

  public static description = 'Remove duplicate entries from customers value packs';

  @flags.number({ description: 'Manually change the batch size of the entries' })
  public batchSize: string;

  @flags.string({ description: 'From Date :: where Customer purchased Value Pack' })
  public from: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    try {
      const dateToCheck = this.from
        ? DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss')
        : DateTime.now().minus({ hours: 24 }).toUTC().toFormat('yyyy-MM-dd HH:mm:ss');

      const valuePacks = await Database.from((subQuery) => {
        subQuery
          .from(CustomerValuePack.table)
          .count('*')
          .whereNotNull(CustomerValuePack.queryColumn('orderId'))
          .andWhere(CustomerValuePack.queryColumn('createdAt'), '>', dateToCheck)
          .groupBy(CustomerValuePack.queryColumn('orderId'))
          .select([`${CustomerValuePack.queryColumn('orderId')}`])
          .as('valuePacks');
      })
        .where('count', '>', 1)
        .select('order_id');

      const orderIds = valuePacks.map((valuePack) => valuePack.order_id);

      const fetchValuePack = await CustomerValuePack.query()
        .pojo<{
          id: number;
          orderId: string;
          createdAt: string;
        }>()
        .whereIn(CustomerValuePack.queryColumn('orderId'), orderIds)
        .orderBy(CustomerValuePack.queryColumn('createdAt'), 'asc')
        .select([
          CustomerValuePack.queryColumn('id'),
          CustomerValuePack.queryColumn('orderId'),
          CustomerValuePack.queryColumn('createdAt'),
        ]);

      const groupByOrder = _.groupBy(fetchValuePack, 'order_id');

      const customerValuePackIds = Object.values(groupByOrder).flatMap((packs) => {
        packs.pop();
        return packs.map((pack) => pack.id);
      });

      await CustomerValuePack.query().whereIn(CustomerValuePack.queryColumn('id'), customerValuePackIds).delete();
    } catch (error) {
      this.logger.error('Error removing duplicate entries:', error.toString());
    }

    this.logger.info('PROCESS STOPPED!!!');
  }
}
