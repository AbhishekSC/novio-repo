import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SingularQueueLog from 'App/Models/SingularQueueLog';

export default class SingularQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SingularQueueLog.table, (table) => {
      table.bigInteger(SingularQueueLog.columnName('id')).primary();
      table.string(SingularQueueLog.columnName('step')).index();
      table.jsonb(SingularQueueLog.columnName('params'));
      table.boolean(SingularQueueLog.columnName('sent')).defaultTo(false);
      table.timestamp(SingularQueueLog.columnName('sentAt'));
      table.string(SingularQueueLog.columnName('remark'));
      table.boolean(SingularQueueLog.columnName('error')).defaultTo(false);
      table.timestamp(SingularQueueLog.columnName('errorAt'));
      table.text(SingularQueueLog.columnName('errorDetails'));
      table.integer(SingularQueueLog.columnName(`retryCount`));
      table.timestamp(SingularQueueLog.columnName('createdAt')).index();
      table.timestamp(SingularQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SingularQueueLog.table);
  }
}
