import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobQueueLog from 'App/Models/IobQueueLog';

export default class CreateIobQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobQueueLog.table, (table) => {
      table.bigInteger(IobQueueLog.columnName('id')).primary();
      table.bigInteger(IobQueueLog.columnName('iobCustomerDetailId')).notNullable().index();
      table.bigInteger(IobQueueLog.columnName('customerId')).index();
      table.string(IobQueueLog.columnName('step'), 50).index();
      table.boolean(IobQueueLog.columnName('processed')).defaultTo(false);
      table.boolean(IobQueueLog.columnName('error')).defaultTo(false);
      table.timestamp(IobQueueLog.columnName('errorAt'));
      table.text(IobQueueLog.columnName('errorDetails'));
      table.integer(IobQueueLog.columnName('retryCount')).defaultTo(0);

      table.timestamp(IobQueueLog.columnName('createdAt')).index();
      table.timestamp(IobQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobQueueLog.table);
  }
}
