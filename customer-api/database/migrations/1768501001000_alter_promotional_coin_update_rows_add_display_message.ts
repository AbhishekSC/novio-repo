import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PromotionalCoinUpdateRow from 'App/Models/PromotionalCoinUpdateRow';

export default class AlterPromotionalCoinUpdateRowsAddDisplayMessage extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PromotionalCoinUpdateRow.table, (table) => {
      table.string(PromotionalCoinUpdateRow.columnName('displayMessage')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PromotionalCoinUpdateRow.table, (table) => {
      table.dropColumn(PromotionalCoinUpdateRow.columnName('displayMessage'));
    });
  }
}
