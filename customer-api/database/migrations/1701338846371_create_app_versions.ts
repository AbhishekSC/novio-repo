import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import AppVersion from 'App/Models/AppVersion';

export default class CreateAppVersion extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(AppVersion.table, (table) => {
      table.bigInteger(AppVersion.columnName('id')).primary();
      table.string(AppVersion.columnName('type'), 20).notNullable().index();
      table.string(AppVersion.columnName('platform'), 20).notNullable().index();
      table.string(AppVersion.columnName('version'), 20).notNullable().index();
      table.bigInteger(AppVersion.columnName('versionNumber')).index();
      table.boolean(AppVersion.columnName('mandatory')).notNullable().index();

      table.dateTime(AppVersion.columnName('createdAt')).index();
      table.dateTime(AppVersion.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(AppVersion.table);
  }
}
