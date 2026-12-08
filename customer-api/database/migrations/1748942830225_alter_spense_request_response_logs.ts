import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';

export default class AlterSpenseRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SpenseRequestResponseLog.table, (table) => {
      table.bigInteger(SpenseRequestResponseLog.columnName('rewardsTransactionId')).index();
      table.bigInteger(SpenseRequestResponseLog.columnName('sbmRewardsQueueLogId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SpenseRequestResponseLog.table, (table) => {
      table.dropColumn(SpenseRequestResponseLog.columnName('rewardsTransactionId'));
      table.dropColumn(SpenseRequestResponseLog.columnName('sbmRewardsQueueLogId'));
    });
  }
}
