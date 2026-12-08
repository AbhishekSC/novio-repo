import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';

export default class AlterReferralRewardTransactionsAddedColumnPayoutIsSentAndPayoutSentAt extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.boolean(ReferralRewardTransaction.columnName('isPayoutSent')).defaultTo(false).notNullable().index();
      table.dateTime(ReferralRewardTransaction.columnName('payoutSentAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ReferralRewardTransaction.table, (table) => {
      table.dropColumn(ReferralRewardTransaction.columnName('isPayoutSent'));
      table.dropColumn(ReferralRewardTransaction.columnName('payoutSentAt'));
    });
  }
}
