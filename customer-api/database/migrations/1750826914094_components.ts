import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Component from 'App/Models/Component';

export default class CreateComponent extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Component.table, (table) => {
      table.bigInteger(Component.columnName('id')).primary().index();
      table.string(Component.columnName('type')).notNullable().index();
      table.jsonb(Component.columnName('data')).nullable();
      table.string(Component.columnName('platform')).notNullable().index();
      table.boolean(Component.columnName('isActive')).notNullable().index();
      table.dateTime(Component.columnName('createdAt')).index();
      table.dateTime(Component.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Component.table);
  }
}
