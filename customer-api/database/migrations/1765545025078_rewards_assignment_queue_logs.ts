import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsAssignmentQueueLog from 'App/Models/RewardsAssignmentQueueLog';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(RewardsAssignmentQueueLog.table, (table) => {
      table.text(RewardsAssignmentQueueLog.columnName('remark'));
      table.unique([RewardsAssignmentQueueLog.columnName('transactionId')]);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(RewardsAssignmentQueueLog.table, (table) => {
      table.dropColumn(RewardsAssignmentQueueLog.columnName('remark'));
      table.dropUnique([RewardsAssignmentQueueLog.columnName('transactionId')]);
    });
  }
}
