import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobPincodeMaster from 'App/Models/IobPincodeMaster';

export default class CreateIobPincodeMasters extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobPincodeMaster.table, (table) => {
      table.bigIncrements(IobPincodeMaster.columnName('id')).primary();
      table.string(IobPincodeMaster.columnName('pincode'), 10).notNullable().unique().index();
      table.string(IobPincodeMaster.columnName('description'), 255).nullable();
      table.string(IobPincodeMaster.columnName('city'), 255).nullable();
      table.string(IobPincodeMaster.columnName('state'), 255).nullable();
      table.string(IobPincodeMaster.columnName('shortState'), 10).nullable();
      table.string(IobPincodeMaster.columnName('iobCityCode'), 20).nullable();
      table.string(IobPincodeMaster.columnName('iobStateCode'), 10).nullable();

      table.dateTime(IobPincodeMaster.columnName('createdAt')).index();
      table.dateTime(IobPincodeMaster.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobPincodeMaster.table);
  }
}
