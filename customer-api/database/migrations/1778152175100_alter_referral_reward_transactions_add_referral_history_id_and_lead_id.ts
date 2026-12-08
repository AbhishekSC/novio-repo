import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';

export default class AlterReferralRewardTranssactionsAddReferralHistoryIdAndLeadId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.bigInteger(ReferralRewardTransaction.columnName('referralHistoryId')).nullable().index();
      table.string(ReferralRewardTransaction.columnName('lenderId'), 50).nullable();
      table.bigInteger(ReferralRewardTransaction.columnName('lenderLeadId')).nullable().index();
      table.dropUnique([
        ReferralRewardTransaction.columnName('referrerId'),
        ReferralRewardTransaction.columnName('refereeId'),
        ReferralRewardTransaction.columnName('recipientType'),
      ]);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.dropColumns(
        ReferralRewardTransaction.columnName('referralHistoryId'),
        ReferralRewardTransaction.columnName('lenderId'),
        ReferralRewardTransaction.columnName('lenderLeadId'),
      );
      table.unique([
        ReferralRewardTransaction.columnName('referrerId'),
        ReferralRewardTransaction.columnName('refereeId'),
        ReferralRewardTransaction.columnName('recipientType'),
      ]);
    });
  }
}
