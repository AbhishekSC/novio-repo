import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDcbTransactionLedger from 'App/Models/CustomerDcbTransactionLedger';

export default class CreateCustomerDcbTransactionLedger extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerDcbTransactionLedger.table, (table) => {
      table.bigInteger(CustomerDcbTransactionLedger.columnName('id')).primary();
      table.bigInteger(CustomerDcbTransactionLedger.columnName('customerId')).notNullable().index();
      table.string(CustomerDcbTransactionLedger.columnName('type')).notNullable().index();
      table.string(CustomerDcbTransactionLedger.columnName('subType')).notNullable().index();
      table.integer(CustomerDcbTransactionLedger.columnName('utilizationReceived'));
      table.float(CustomerDcbTransactionLedger.columnName('threshold'));
      table.float(CustomerDcbTransactionLedger.columnName('creditLimit'));
      table.float(CustomerDcbTransactionLedger.columnName('transactionValue'));
      table.float(CustomerDcbTransactionLedger.columnName('totalUtilized')).notNullable();
      table.float(CustomerDcbTransactionLedger.columnName('totalUtilization')).notNullable();
      table.float(CustomerDcbTransactionLedger.columnName('availableLimit')).notNullable();
      table.bigInteger(CustomerDcbTransactionLedger.columnName('dcbTimelineId')).index();
      table.boolean(CustomerDcbTransactionLedger.columnName('isManualEntry')).defaultTo(false).index();
      table.string(CustomerDcbTransactionLedger.columnName('eventName')).notNullable().index();

      table.datetime(CustomerDcbTransactionLedger.columnName('createdAt')).index();
      table.datetime(CustomerDcbTransactionLedger.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerDcbTransactionLedger.table);
  }
}
