import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDcbTransactionLedger from 'App/Models/CustomerDcbTransactionLedger';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

export default class AlterCreditCardUtilizationToFloat extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.double(SbmCustomerDetail.columnName('creditCardUtilization')).alter();
    });
    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.double(DcbCustomerDetail.columnName('creditCardUtilization')).alter();
    });
    this.schema.alterTable(CustomerSbmTransactionLedger.table, (table) => {
      table.double(CustomerSbmTransactionLedger.columnName('utilizationReceived')).alter();
    });
    this.schema.alterTable(CustomerDcbTransactionLedger.table, (table) => {
      table.double(CustomerDcbTransactionLedger.columnName('utilizationReceived')).alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.integer(SbmCustomerDetail.columnName('creditCardUtilization')).alter();
    });
    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.integer(DcbCustomerDetail.columnName('creditCardUtilization')).alter();
    });
    this.schema.alterTable(CustomerSbmTransactionLedger.table, (table) => {
      table.integer(CustomerSbmTransactionLedger.columnName('utilizationReceived')).alter();
    });
    this.schema.alterTable(CustomerDcbTransactionLedger.table, (table) => {
      table.integer(CustomerDcbTransactionLedger.columnName('utilizationReceived')).alter();
    });
  }
}
