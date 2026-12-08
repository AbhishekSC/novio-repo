import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';

export default class CreateCustomerSbmTransactionLedger extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerSbmTransactionLedger.table, (table) => {
      table.bigInteger(CustomerSbmTransactionLedger.columnName('id')).primary();
      table.bigInteger(CustomerSbmTransactionLedger.columnName('customerId')).notNullable().index();
      table.string(CustomerSbmTransactionLedger.columnName('type')).notNullable().index();
      table.string(CustomerSbmTransactionLedger.columnName('subType')).notNullable().index();
      table.integer(CustomerSbmTransactionLedger.columnName('utilizationReceived'));
      table.float(CustomerSbmTransactionLedger.columnName('threshold'));
      table.float(CustomerSbmTransactionLedger.columnName('creditLimit'));
      table.float(CustomerSbmTransactionLedger.columnName('transactionValue'));
      table.float(CustomerSbmTransactionLedger.columnName('totalUtilized')).notNullable();
      table.float(CustomerSbmTransactionLedger.columnName('totalUtilization')).notNullable();
      table.float(CustomerSbmTransactionLedger.columnName('availableLimit')).notNullable();
      table.bigInteger('spense_webhook_log_id').index();
      table.string(CustomerSbmTransactionLedger.columnName('eventName')).notNullable().index();

      table.datetime(CustomerSbmTransactionLedger.columnName('createdAt')).index();
      table.datetime(CustomerSbmTransactionLedger.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerSbmTransactionLedger.table);
  }
}
