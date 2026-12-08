import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ScreenView from 'App/Models/ScreenView';

export default class CreateScreenView extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ScreenView.table, (table) => {
      table.bigInteger(ScreenView.columnName('id')).primary().index();
      table.string(ScreenView.columnName('userCategory')).index().notNullable();
      table.string(ScreenView.columnName('screen')).notNullable().index();
      table.jsonb(ScreenView.columnName('componentDetails')).notNullable();
      table.dateTime(ScreenView.columnName('createdAt')).index();
      table.dateTime(ScreenView.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ScreenView.table);
  }
}
