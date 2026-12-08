import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import LenderProduct from 'App/Models/LenderProduct';

export default class CreateLenderProductTables extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(LenderProduct.table, (table) => {
      table.string(LenderProduct.columnName('id')).primary();
      table.string(LenderProduct.columnName('name'), 150).notNullable();
      table.string(LenderProduct.columnName('lenderId'), 50).notNullable().index();
      table.string(LenderProduct.columnName('productId'), 50).notNullable().index();
      table.string(LenderProduct.columnName('subProductId'), 50).nullable().index();
      table.boolean(LenderProduct.columnName('isActive')).notNullable().defaultTo(true).index();
      table.integer(LenderProduct.columnName('issuedReapplyDays')).nullable().defaultTo(180);
      table.integer(LenderProduct.columnName('rejectedReapplyDays')).nullable().defaultTo(90);
      table.string(LenderProduct.columnName('logo'), 255).nullable();
      table.string(LenderProduct.columnName('icon'), 255).nullable();
      table.integer(LenderProduct.columnName('order')).notNullable().defaultTo(0).index();
      table.boolean(LenderProduct.columnName('isAppActive')).notNullable().defaultTo(true).index();
      table.boolean(LenderProduct.columnName('isWebActive')).notNullable().defaultTo(false);
      table.string(LenderProduct.columnName('shortName'), 100).nullable();
      table.dateTime(LenderProduct.columnName('createdAt')).index();
      table.dateTime(LenderProduct.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(LenderProduct.table);
  }
}
