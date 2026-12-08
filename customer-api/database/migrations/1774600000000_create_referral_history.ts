import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferralHistory from 'App/Models/ReferralHistory';

export default class CreateReferralHistory extends BaseSchema {
  protected tableName = 'tbl_referral_history';

  public async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigInteger(ReferralHistory.columnName('id')).primary();

      table.bigInteger(ReferralHistory.columnName('referrerId')).notNullable().index();
      table.bigInteger(ReferralHistory.columnName('refereeId')).notNullable().index();
      table.boolean(ReferralHistory.columnName('isRegistered')).index().defaultTo(false);
      table.string(ReferralHistory.columnName('referrerCode'), 20).notNullable();
      table.boolean(ReferralHistory.columnName('isJourneyStarted')).index().defaultTo(false);
      table.string(ReferralHistory.columnName('lenderId'), 20).nullable();
      table.boolean(ReferralHistory.columnName('isCardIssued')).index().defaultTo(false);
      table.jsonb(ReferralHistory.columnName('meta')).nullable();

      table.timestamp(ReferralHistory.columnName('createdAt')).index();
      table.timestamp(ReferralHistory.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
