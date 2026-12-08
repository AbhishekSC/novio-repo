import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerValuePack from 'App/Models/CustomerValuePack';

export default class CreateCustomerValuePack extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerValuePack.table, (table) => {
      table.bigInteger(CustomerValuePack.columnName('id')).primary();
      table.bigInteger(CustomerValuePack.columnName('customerId')).index().notNullable();
      table.string(CustomerValuePack.columnName('valuePackId')).index().notNullable();
      table.jsonb(CustomerValuePack.columnName('valuePack')).notNullable();
      table.string(CustomerValuePack.columnName('transactionStatus')).notNullable();
      table.dateTime(CustomerValuePack.columnName('startDate')).notNullable();
      table.dateTime(CustomerValuePack.columnName('expiryDate'));
      table.boolean(CustomerValuePack.columnName('isTermsAccepted')).notNullable();
      table.integer(CustomerValuePack.columnName('price'));
      table.string(CustomerValuePack.columnName('remark'));
      table.string(CustomerValuePack.columnName('orderId')).index();
      table.bigInteger(CustomerValuePack.columnName('transactionId')).index();
      table.jsonb(CustomerValuePack.columnName('meta'));

      table.dateTime(CustomerValuePack.columnName('createdAt')).index();
      table.dateTime(CustomerValuePack.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerValuePack.table);
  }
}
