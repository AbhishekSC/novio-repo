import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import HarmfulApplication from 'App/Models/HarmfulApplication';

export default class CreateHarmfulApplication extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(HarmfulApplication.table, (table) => {
      table.bigInteger(HarmfulApplication.columnName('id')).primary();
      table.string(HarmfulApplication.columnName('applicationId')).notNullable().index();
      table.string(HarmfulApplication.columnName('action')).notNullable().index();

      table.dateTime(HarmfulApplication.columnName('createdAt')).index();
      table.dateTime(HarmfulApplication.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(HarmfulApplication.table);
  }
}
