import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerTimeline from 'App/Models/SbmCustomerTimeline';

export default class CreateSbmCustomerTimeline extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmCustomerTimeline.table, (table) => {
      table.bigInteger(SbmCustomerTimeline.columnName('id')).primary();
      table.bigInteger(SbmCustomerTimeline.columnName('customerId')).notNullable().index();
      table.string(SbmCustomerTimeline.columnName('status'));
      table.string(SbmCustomerTimeline.columnName('subStatus'));
      table.dateTime(SbmCustomerTimeline.columnName('createdAt')).index();
      table.dateTime(SbmCustomerTimeline.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmCustomerTimeline.table);
  }
}
