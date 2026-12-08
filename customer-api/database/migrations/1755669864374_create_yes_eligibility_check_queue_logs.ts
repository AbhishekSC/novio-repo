import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesEligibilityCheckQueueLog from 'App/Models/YesEligibilityCheckQueueLog';

export default class CreateYesEligibilityCheckQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(YesEligibilityCheckQueueLog.table, (table) => {
      table.bigInteger(YesEligibilityCheckQueueLog.columnName('id')).primary();
      table.bigInteger(YesEligibilityCheckQueueLog.columnName('customerId')).index();
      table.jsonb(YesEligibilityCheckQueueLog.columnName('response'));
      table.boolean(YesEligibilityCheckQueueLog.columnName('processed')).defaultTo(false);
      table.dateTime(YesEligibilityCheckQueueLog.columnName('processedAt'));
      table.boolean(YesEligibilityCheckQueueLog.columnName('error')).defaultTo(false);
      table.dateTime(YesEligibilityCheckQueueLog.columnName('errorAt')).nullable();
      table.string(YesEligibilityCheckQueueLog.columnName('errorDetails')).nullable();

      table.dateTime(YesEligibilityCheckQueueLog.columnName('createdAt')).index();
      table.dateTime(YesEligibilityCheckQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(YesEligibilityCheckQueueLog.table);
  }
}
