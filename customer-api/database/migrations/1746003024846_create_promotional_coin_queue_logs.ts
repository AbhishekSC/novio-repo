import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PromotionalCoinQueueLog from 'App/Models/PromotionalCoinQueueLog';

export default class CreatePromotionalCoinQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PromotionalCoinQueueLog.table, (table) => {
      table.bigInteger(PromotionalCoinQueueLog.columnName('id')).primary();
      table.bigInteger(PromotionalCoinQueueLog.columnName('documentId')).notNullable().index();
      table.bigInteger(PromotionalCoinQueueLog.columnName('adminId')).notNullable().index();

      table.boolean(PromotionalCoinQueueLog.columnName('success')).defaultTo(false);
      table.boolean(PromotionalCoinQueueLog.columnName('isCompleted')).defaultTo(false);
      table.boolean(PromotionalCoinQueueLog.columnName('error')).defaultTo(false);
      table.dateTime(PromotionalCoinQueueLog.columnName('errorAt')).index();
      table.text(PromotionalCoinQueueLog.columnName('errorDetails'));

      table.dateTime(PromotionalCoinQueueLog.columnName('createdAt')).index();
      table.dateTime(PromotionalCoinQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PromotionalCoinQueueLog.table);
  }
}
