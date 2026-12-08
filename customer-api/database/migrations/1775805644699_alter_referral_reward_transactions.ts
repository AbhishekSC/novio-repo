import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';

export default class AlterReferralRewardTransactionextends extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.integer(ReferralRewardTransaction.columnName('referralNumber'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.dropColumn(ReferralRewardTransaction.columnName('referralNumber'));
    });
  }
}
