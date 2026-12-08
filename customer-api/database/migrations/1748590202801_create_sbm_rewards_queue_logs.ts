import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmRewardsQueueLog from 'App/Models/SbmRewardsQueueLog';

export default class CreateSbmRewardsQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmRewardsQueueLog.table, (table) => {
      table.bigInteger(SbmRewardsQueueLog.columnName('id')).primary();
      table.string(SbmRewardsQueueLog.columnName('groupId')).notNullable().index();
      table.integer(SbmRewardsQueueLog.columnName('page')).notNullable().index();
      table.integer(SbmRewardsQueueLog.columnName('limit')).notNullable().index();
      table.string(SbmRewardsQueueLog.columnName('requestDate')).notNullable().index();
      table.jsonb(SbmRewardsQueueLog.columnName('response'));
      table.boolean(SbmRewardsQueueLog.columnName('processed')).defaultTo(false);
      table.timestamp(SbmRewardsQueueLog.columnName('processedAt'));
      table.boolean(SbmRewardsQueueLog.columnName('error')).defaultTo(false).index();
      table.timestamp(SbmRewardsQueueLog.columnName('errorAt'));
      table.jsonb(SbmRewardsQueueLog.columnName('errorDetails'));
      table.string(SbmRewardsQueueLog.columnName('status')).notNullable().index();
      table.integer(SbmRewardsQueueLog.columnName('retryCount')).defaultTo(0).index();

      table.timestamp(SbmRewardsQueueLog.columnName('createdAt')).index();
      table.timestamp(SbmRewardsQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmRewardsQueueLog.table);
  }
}
