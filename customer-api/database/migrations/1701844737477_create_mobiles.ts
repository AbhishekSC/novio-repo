import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Mobile from 'App/Models/Mobile';

export default class CreateMobile extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Mobile.table, (table) => {
      table.bigInteger(Mobile.columnName('id')).primary();
      table.bigInteger(Mobile.columnName('mobile')).notNullable().index();
      table.jsonb(Mobile.columnName('meta'));
      table.bigInteger(Mobile.columnName('customerId'));

      table.dateTime(Mobile.columnName('createdAt')).index();
      table.dateTime(Mobile.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Mobile.table);
  }
}
