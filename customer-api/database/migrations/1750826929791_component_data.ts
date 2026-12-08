import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ComponentData from 'App/Models/ComponentData';

export default class CreateComponentData extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ComponentData.table, (table) => {
      table.string(ComponentData.columnName('id')).primary().index();
      table.boolean(ComponentData.columnName('isActive')).notNullable().index();
      table.jsonb(ComponentData.columnName('values')).notNullable();
      table.dateTime(ComponentData.columnName('createdAt')).index();
      table.dateTime(ComponentData.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ComponentData.table);
  }
}
