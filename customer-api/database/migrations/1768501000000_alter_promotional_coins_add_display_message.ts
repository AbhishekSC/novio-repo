import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PromotionalCoin from 'App/Models/PromotionalCoin';

export default class AlterPromotionalCoinsAddDisplayMessage extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PromotionalCoin.table, (table) => {
      table.string(PromotionalCoin.columnName('displayMessage')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PromotionalCoin.table, (table) => {
      table.dropColumn(PromotionalCoin.columnName('displayMessage'));
    });
  }
}
