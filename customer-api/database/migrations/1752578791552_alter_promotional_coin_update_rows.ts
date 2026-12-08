import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PromotionalCoinUpdateRow from 'App/Models/PromotionalCoinUpdateRow';

export default class AlterPromotionalCoinUpdateRows extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PromotionalCoinUpdateRow.table, (table) => {
      table.string(PromotionalCoinUpdateRow.columnName('customerCode')).index();
      table.dropColumn('customer_id');
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PromotionalCoinUpdateRow.table, (table) => {
      table.dropColumn(PromotionalCoinUpdateRow.columnName('customerCode'));
      table.string('customer_id');
    });
  }
}
