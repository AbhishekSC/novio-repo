import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferEarnRewardRow from 'App/Models/ReferEarnRewardRow';

export default class CreateReferEarnRewardRows extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ReferEarnRewardRow.table, (table) => {
      table.bigInteger(ReferEarnRewardRow.columnName('id')).primary();
      table.bigInteger(ReferEarnRewardRow.columnName('referEarnRewardQueueId')).notNullable().index();

      table.bigInteger(ReferEarnRewardRow.columnName('referralTransactionId')).index();
      table.string(ReferEarnRewardRow.columnName('vpaId'));
      table.string(ReferEarnRewardRow.columnName('novioId')).index();
      table.string(ReferEarnRewardRow.columnName('mobileNumber'));
      table.string(ReferEarnRewardRow.columnName('name'));
      table.string(ReferEarnRewardRow.columnName('type'));
      table.string(ReferEarnRewardRow.columnName('refereeNovioId'));
      table.string(ReferEarnRewardRow.columnName('cardIssuedDate'));
      table.string(ReferEarnRewardRow.columnName('lender'));
      table.string(ReferEarnRewardRow.columnName('fdAmount'));
      table.string(ReferEarnRewardRow.columnName('campaignName'));
      table.string(ReferEarnRewardRow.columnName('paymentAmount'));
      table.string(ReferEarnRewardRow.columnName('paymentStatus'));
      table.string(ReferEarnRewardRow.columnName('paymentDate'));
      table.string(ReferEarnRewardRow.columnName('remarks'));

      table.boolean(ReferEarnRewardRow.columnName('error')).defaultTo(false);
      table.boolean(ReferEarnRewardRow.columnName('success')).defaultTo(false);
      table.text(ReferEarnRewardRow.columnName('response'));

      table.dateTime(ReferEarnRewardRow.columnName('createdAt')).index();
      table.dateTime(ReferEarnRewardRow.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ReferEarnRewardRow.table);
  }
}
