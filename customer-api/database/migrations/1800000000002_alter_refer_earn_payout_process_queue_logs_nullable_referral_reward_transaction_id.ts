import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferEarnPayoutProcessQueueLog from 'App/Models/ReferEarnPayoutProcessQueueLog.ts';

export default class AlterReferEarnPayoutProcessQueueLogsNullableReferralRewardTransactionId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ReferEarnPayoutProcessQueueLog.table, (table) => {
      table.bigInteger(ReferEarnPayoutProcessQueueLog.columnName('referralRewardTransactionId')).nullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ReferEarnPayoutProcessQueueLog.table, (table) => {
      table.bigInteger(ReferEarnPayoutProcessQueueLog.columnName('referralRewardTransactionId')).notNullable().alter();
    });
  }
}
