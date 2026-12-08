import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DynamicBanner from 'App/Models/DynamicBanner';

export default class CreateDynamicBanner extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DynamicBanner.table, (table) => {
      table.bigInteger(DynamicBanner.columnName('id')).primary();
      table.bigInteger(DynamicBanner.columnName('customerId')).notNullable().index();
      table.string(DynamicBanner.columnName('image')).notNullable();
      table.string(DynamicBanner.columnName('type')).notNullable();
      table.string(DynamicBanner.columnName('screen')).notNullable().index();
      table.string(DynamicBanner.columnName('target'));
      table.string(DynamicBanner.columnName('targetUrl'));
      table.boolean(DynamicBanner.columnName('isActive')).defaultTo(true);
      table.boolean(DynamicBanner.columnName('clearCache')).notNullable();
      table.jsonb(DynamicBanner.columnName('meta'));
      table.integer(DynamicBanner.columnName('order')).notNullable();
      table.dateTime(DynamicBanner.columnName('startDate'));
      table.dateTime(DynamicBanner.columnName('endDate'));
      table.dateTime(DynamicBanner.columnName('createdAt'));
      table.dateTime(DynamicBanner.columnName('updatedAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DynamicBanner.table);
  }
}
