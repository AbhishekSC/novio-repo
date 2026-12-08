import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';

export default class AlterReferralRewardTransactionsAddColumnEventProcessed extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.boolean(ReferralRewardTransaction.columnName('eventProcessed')).defaultTo(false).notNullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.dropColumn(ReferralRewardTransaction.columnName('eventProcessed'));
    });
  }
}
