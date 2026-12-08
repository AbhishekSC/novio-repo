import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PromotionalCoin from 'App/Models/PromotionalCoin';

export default class CreatePromotionalCoin extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PromotionalCoin.table, (table) => {
      table.bigInteger(PromotionalCoin.columnName('id')).primary();
      table.string(PromotionalCoin.columnName('source')).notNullable().index();
      table.bigInteger(PromotionalCoin.columnName('customerId')).notNullable().index();
      table.bigInteger(PromotionalCoin.columnName('mobileNumber')).notNullable().index();
      table.integer(PromotionalCoin.columnName('rewardPoints')).notNullable();
      table.dateTime(PromotionalCoin.columnName('endDate')).notNullable().index();
      table.boolean(PromotionalCoin.columnName('isNotified')).notNullable().index().defaultTo(false);

      table.dateTime(PromotionalCoin.columnName('createdAt')).index();
      table.dateTime(PromotionalCoin.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PromotionalCoin.table);
  }
}
