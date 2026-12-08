import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import MilestoneResetQueueLog from 'App/Models/MilestoneResetQueueLog';

export default class CreateMilestoneResetQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(MilestoneResetQueueLog.table, (table) => {
      table.bigInteger(MilestoneResetQueueLog.columnName('id')).primary().index();
      table.bigInteger(MilestoneResetQueueLog.columnName('customerId')).notNullable().index();
      table.boolean(MilestoneResetQueueLog.columnName('processed')).defaultTo(false);
      table.dateTime(MilestoneResetQueueLog.columnName('processedAt')).nullable();
      table.boolean(MilestoneResetQueueLog.columnName('error')).defaultTo(false).index();
      table.dateTime(MilestoneResetQueueLog.columnName('errorAt')).nullable();
      table.text(MilestoneResetQueueLog.columnName('errorDetails')).nullable();
      table.integer(MilestoneResetQueueLog.columnName('retryCount')).defaultTo(0).index();
      table.dateTime(MilestoneResetQueueLog.columnName('createdAt')).notNullable().index();
      table.dateTime(MilestoneResetQueueLog.columnName('updatedAt')).notNullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(MilestoneResetQueueLog.table);
  }
}
