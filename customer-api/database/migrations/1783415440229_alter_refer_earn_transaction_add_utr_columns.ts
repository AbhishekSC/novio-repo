import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import ReferEarnRewardRow from 'App/Models/ReferEarnRewardRow';

export default class AlterReferEarnTransactionAddUTRColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.string(ReferralRewardTransaction.columnName('utr'), 50);
    });
    this.schema.alterTable(ReferEarnRewardRow.table, (table) => {
      table.string(ReferEarnRewardRow.columnName('utr'), 50);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.dropColumn(ReferralRewardTransaction.columnName('utr'));
    });
    this.schema.alterTable(ReferEarnRewardRow.table, (table) => {
      table.dropColumn(ReferEarnRewardRow.columnName('utr'));
    });
  }
}
