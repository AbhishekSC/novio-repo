import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ValuePackSection from 'App/Models/ValuePackSection';

export default class CreateValuePackSection extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ValuePackSection.table, (table) => {
      table.bigInteger(ValuePackSection.columnName('id')).primary();
      table.string(ValuePackSection.columnName('sectionName')).notNullable();
      table.boolean(ValuePackSection.columnName('isActive')).notNullable();
      table.jsonb(ValuePackSection.columnName('meta'));

      table.dateTime(ValuePackSection.columnName('createdAt')).index();
      table.dateTime(ValuePackSection.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ValuePackSection.table);
  }
}
