import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerTimeline from 'App/Models/IobCustomerTimeline';

export default class CreateIobCustomerTimelines extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobCustomerTimeline.table, (table) => {
      table.bigInteger(IobCustomerTimeline.columnName('id')).primary();
      table.bigInteger(IobCustomerTimeline.columnName('customerId')).notNullable().index();
      table.bigInteger(IobCustomerTimeline.columnName('iobCustomerDetailId')).notNullable().index();
      table.string(IobCustomerTimeline.columnName('status'), 100).notNullable().index();
      table.string(IobCustomerTimeline.columnName('subStatus'), 200);

      table.dateTime(IobCustomerTimeline.columnName('createdAt')).index();
      table.dateTime(IobCustomerTimeline.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobCustomerTimeline.table);
  }
}
