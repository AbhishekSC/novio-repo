import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerReward from 'App/Models/CustomerReward';

export default class CreateCustomerRewards extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerReward.table, (table) => {
      table.bigInteger(CustomerReward.columnName('id')).primary();
      table.bigInteger(CustomerReward.columnName('customerId')).notNullable().index();
      table.string(CustomerReward.columnName('voucherId')).notNullable().index();
      table.string(CustomerReward.columnName('transactionStatus')).notNullable().index();
      table.dateTime(CustomerReward.columnName('startDate')).index();
      table.dateTime(CustomerReward.columnName('expiryDate')).index();
      table.integer(CustomerReward.columnName('amount')).notNullable();
      table.integer(CustomerReward.columnName('coins')).notNullable();
      table.string(CustomerReward.columnName('remark'));
      table.jsonb(CustomerReward.columnName('meta'));
      table.string(CustomerReward.columnName('orderId')).index();
      table.string(CustomerReward.columnName('status')).notNullable().index();
      table.jsonb(CustomerReward.columnName('redemptionDetails'));
      table.jsonb(CustomerReward.columnName('voucherDetails'));
      table.boolean(CustomerReward.columnName('isDeleted')).defaultTo(false).index();
      table.boolean(CustomerReward.columnName('isSbmCoinUsageSynced')).defaultTo(false).index();
      table.bigInteger(CustomerReward.columnName('transactionId')).notNullable().index();
      table.bigInteger(CustomerReward.columnName('rewardTransactionId')).notNullable().index();
      table.bigInteger(CustomerReward.columnName('invoiceNumber')).index();
      table.bigInteger(CustomerReward.columnName('documentId')).index();

      table.dateTime(CustomerReward.columnName('createdAt')).index();
      table.dateTime(CustomerReward.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerReward.table);
  }
}
