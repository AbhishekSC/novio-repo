import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauLenderMapping from 'App/Models/BureauLenderMapping';

export default class CreateBureauLenderMapping extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BureauLenderMapping.table, (table) => {
      table.bigInteger(BureauLenderMapping.columnName('id')).primary();
      table.string(BureauLenderMapping.columnName('bankName')).notNullable().index();
      table.string(BureauLenderMapping.columnName('lenderId')).notNullable().index();

      table.dateTime(BureauLenderMapping.columnName('createdAt')).index();
      table.dateTime(BureauLenderMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BureauLenderMapping.table);
  }
}
