import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmVisaUser from 'App/Models/SbmVisaUser';

export default class CreateSbmVisaUsers extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmVisaUser.table, (table) => {
      table.bigIncrements(SbmVisaUser.columnName('id')).primary();
      table.bigInteger(SbmVisaUser.columnName('mobile')).notNullable().unique().index();
      table.string(SbmVisaUser.columnName('email'), 100).notNullable().index();

      table.dateTime(SbmVisaUser.columnName('createdAt')).defaultTo(this.now()).index();
      table.dateTime(SbmVisaUser.columnName('updatedAt')).defaultTo(this.now()).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmVisaUser.table);
  }
}
