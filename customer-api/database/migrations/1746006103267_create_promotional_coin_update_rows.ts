import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PromotionalCoinUpdateRow from 'App/Models/PromotionalCoinUpdateRow';

export default class CreatePromotionalCoinUpdateRow extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PromotionalCoinUpdateRow.table, (table) => {
      table.bigInteger(PromotionalCoinUpdateRow.columnName('id')).primary();
      table.bigInteger(PromotionalCoinUpdateRow.columnName('logId')).notNullable().index();
      table.string(PromotionalCoinUpdateRow.columnName('source'));
      table.string('customerId');
      table.string(PromotionalCoinUpdateRow.columnName('mobileNumber'));
      table.string(PromotionalCoinUpdateRow.columnName('rewardPoints'));
      table.string(PromotionalCoinUpdateRow.columnName('endDate'));
      table.boolean(PromotionalCoinUpdateRow.columnName('error')).defaultTo(false);
      table.boolean(PromotionalCoinUpdateRow.columnName('success')).defaultTo(false);
      table.text(PromotionalCoinUpdateRow.columnName('response'));

      table.dateTime(PromotionalCoinUpdateRow.columnName('createdAt')).index();
      table.dateTime(PromotionalCoinUpdateRow.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PromotionalCoinUpdateRow.table);
  }
}
