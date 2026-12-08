import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';

export default class AlterReferralRewardTransactionAddColumnDisburses extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.dateTime(ReferralRewardTransaction.columnName('disbursedDate'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.dropColumn(ReferralRewardTransaction.columnName('disbursedDate'));
    });
  }
}
