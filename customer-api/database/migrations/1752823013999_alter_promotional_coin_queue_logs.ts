import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PromotionalCoinQueueLog from 'App/Models/PromotionalCoinQueueLog';

export default class AlterPromotionalCoinQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PromotionalCoinQueueLog.table, (table) => {
      table.index(PromotionalCoinQueueLog.columnName('error'));
      table.dropIndex(PromotionalCoinQueueLog.columnName('errorAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PromotionalCoinQueueLog.table, (table) => {
      table.dropIndex(PromotionalCoinQueueLog.columnName('error'));
      table.index(PromotionalCoinQueueLog.columnName('errorAt'));
    });
  }
}
