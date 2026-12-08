import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobApplicationLog from 'App/Models/IobApplicationLog';

export default class CreateIobApplicationLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobApplicationLog.table, (table) => {
      table.bigInteger(IobApplicationLog.columnName('id')).primary();
      table.bigInteger(IobApplicationLog.columnName('customerId')).notNullable().index();
      table.bigInteger(IobApplicationLog.columnName('iobCustomerDetailId')).notNullable().index();
      table.boolean(IobApplicationLog.columnName('success')).defaultTo(false);
      table.boolean(IobApplicationLog.columnName('error')).defaultTo(false);
      table.timestamp(IobApplicationLog.columnName('errorAt')).nullable();
      table.text(IobApplicationLog.columnName('errorDetails')).nullable();

      table.timestamp(IobApplicationLog.columnName('createdAt')).index();
      table.timestamp(IobApplicationLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobApplicationLog.table);
  }
}
