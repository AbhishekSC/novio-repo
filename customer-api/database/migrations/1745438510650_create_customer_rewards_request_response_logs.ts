import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerRewardsRequestResponseLog from 'App/Models/CustomerRewardsRequestResponseLog';

export default class CreateCustomerRewardsRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerRewardsRequestResponseLog.table, (table) => {
      table.bigInteger(CustomerRewardsRequestResponseLog.columnName('id')).primary();
      table.bigInteger(CustomerRewardsRequestResponseLog.columnName('customerId')).notNullable().index();
      table.string(CustomerRewardsRequestResponseLog.columnName('voucherId')).notNullable().index();
      table.bigInteger(CustomerRewardsRequestResponseLog.columnName('transactionId')).notNullable().index();
      table.string(CustomerRewardsRequestResponseLog.columnName('step'), 30).notNullable().index();
      table.string(CustomerRewardsRequestResponseLog.columnName('voucherPartner'), 30).notNullable().index();
      table.jsonb(CustomerRewardsRequestResponseLog.columnName('request'));
      table.text(CustomerRewardsRequestResponseLog.columnName('requestRaw'));
      table.jsonb(CustomerRewardsRequestResponseLog.columnName('response'));
      table.text(CustomerRewardsRequestResponseLog.columnName('responseRaw'));
      table.jsonb(CustomerRewardsRequestResponseLog.columnName('errorDetails'));
      table.string(CustomerRewardsRequestResponseLog.columnName('errorCode')).index();
      table.integer(CustomerRewardsRequestResponseLog.columnName('httpStatus')).index();
      table.integer(CustomerRewardsRequestResponseLog.columnName('responseTime'));

      table.dateTime(CustomerRewardsRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(CustomerRewardsRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerRewardsRequestResponseLog.table);
  }
}
