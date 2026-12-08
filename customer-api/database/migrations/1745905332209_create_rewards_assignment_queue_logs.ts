import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsAssignmentQueueLog from 'App/Models/RewardsAssignmentQueueLog';

export default class CreateRewardsAssignmentQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardsAssignmentQueueLog.table, (table) => {
      table.bigInteger(RewardsAssignmentQueueLog.columnName('id')).primary();
      table.bigInteger(RewardsAssignmentQueueLog.columnName('customerId')).notNullable().index();
      table.string(RewardsAssignmentQueueLog.columnName('voucherId')).notNullable().index();
      table.bigInteger(RewardsAssignmentQueueLog.columnName('transactionId')).notNullable().index();
      table.string(RewardsAssignmentQueueLog.columnName('assignmentStatus')).notNullable().index();
      table.string(RewardsAssignmentQueueLog.columnName('voucherPartner')).notNullable().index();
      table.boolean(RewardsAssignmentQueueLog.columnName('processed')).defaultTo(false);
      table.timestamp(RewardsAssignmentQueueLog.columnName('processedAt'));
      table.boolean(RewardsAssignmentQueueLog.columnName('error')).defaultTo(false).index();
      table.timestamp(RewardsAssignmentQueueLog.columnName('errorAt'));
      table.text(RewardsAssignmentQueueLog.columnName('errorDetails'));
      table.integer(RewardsAssignmentQueueLog.columnName('retryCount')).defaultTo(0).index();
      table.timestamp(RewardsAssignmentQueueLog.columnName('createdAt')).index();
      table.timestamp(RewardsAssignmentQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardsAssignmentQueueLog.table);
  }
}
