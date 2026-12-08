import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardAnalysisReportsQueueLog from 'App/Models/RewardAnalysisReportsQueueLog';

export default class CreateRewardAnalysisReportsQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardAnalysisReportsQueueLog.table, (table) => {
      table.bigInteger(RewardAnalysisReportsQueueLog.columnName('id')).primary();
      table.jsonb(RewardAnalysisReportsQueueLog.columnName('params')).notNullable();
      table.boolean(RewardAnalysisReportsQueueLog.columnName('processed')).index();
      table.dateTime(RewardAnalysisReportsQueueLog.columnName('processedAt')).index();
      table.boolean(RewardAnalysisReportsQueueLog.columnName('error')).index();
      table.dateTime(RewardAnalysisReportsQueueLog.columnName('errorAt')).index();
      table.jsonb(RewardAnalysisReportsQueueLog.columnName('errorDetails'));
      table.jsonb(RewardAnalysisReportsQueueLog.columnName('meta'));
      table.dateTime(RewardAnalysisReportsQueueLog.columnName('createdAt')).index();
      table.dateTime(RewardAnalysisReportsQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardAnalysisReportsQueueLog.table);
  }
}
