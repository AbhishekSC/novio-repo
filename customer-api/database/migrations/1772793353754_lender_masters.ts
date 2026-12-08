import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import LenderMaster from 'App/Models/LenderMaster';

export default class CreateLenderMasters extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(LenderMaster.table, (table) => {
      table.string(LenderMaster.columnName('id'), 100).primary();
      table.string(LenderMaster.columnName('type'), 100).notNullable().index();
      table.string(LenderMaster.columnName('name'), 255).notNullable();
      table.string(LenderMaster.columnName('value'), 100).notNullable();
      table.string(LenderMaster.columnName('code'), 100).notNullable();
      table.integer(LenderMaster.columnName('order')).notNullable().defaultTo(0);

      table.dateTime(LenderMaster.columnName('createdAt')).index();
      table.dateTime(LenderMaster.columnName('updatedAt')).index();

      table.index([LenderMaster.columnName('type'), LenderMaster.columnName('order')]);
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(LenderMaster.table);
  }
}
