import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';

export default class CreateReferralRewardTransactions extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ReferralRewardTransaction.table, (table) => {
      table.bigInteger(ReferralRewardTransaction.columnName('id')).primary();

      table.string(ReferralRewardTransaction.columnName('campaignId')).index();
      table.bigInteger(ReferralRewardTransaction.columnName('referrerId')).notNullable().index();
      table.bigInteger(ReferralRewardTransaction.columnName('refereeId')).notNullable().index();
      table.string(ReferralRewardTransaction.columnName('journeyStatus'), 20).notNullable().index();
      table.string(ReferralRewardTransaction.columnName('recipientType'), 20).notNullable().index();
      table.decimal(ReferralRewardTransaction.columnName('amount'), 10, 2).defaultTo(0);
      table.boolean(ReferralRewardTransaction.columnName('amountProcessed')).notNullable().defaultTo(false);
      table.integer(ReferralRewardTransaction.columnName('novioCoin')).defaultTo(0);
      table.boolean(ReferralRewardTransaction.columnName('novioCoinProcessed')).notNullable().defaultTo(false);
      table.boolean(ReferralRewardTransaction.columnName('isRefereeThresHoldMet')).index().defaultTo(false);
      table.string(ReferralRewardTransaction.columnName('status'), 30).notNullable().defaultTo('IN_PROCESS').index();
      table.boolean(ReferralRewardTransaction.columnName('error')).notNullable().defaultTo(false);
      table.string(ReferralRewardTransaction.columnName('remark'), 255).nullable();
      table.timestamp(ReferralRewardTransaction.columnName('processedAt')).index();
      table.timestamp(ReferralRewardTransaction.columnName('createdAt')).index();
      table.timestamp(ReferralRewardTransaction.columnName('updatedAt')).index();

      table.unique([
        ReferralRewardTransaction.columnName('referrerId'),
        ReferralRewardTransaction.columnName('refereeId'),
        ReferralRewardTransaction.columnName('recipientType'),
      ]);
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ReferralRewardTransaction.table);
  }
}
