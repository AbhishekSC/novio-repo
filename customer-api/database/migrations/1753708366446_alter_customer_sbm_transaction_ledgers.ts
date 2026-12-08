import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';

export default class AlterCustomerSbmTransactionLedger extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmTransactionLedger.table, (table) => {
      table.dropColumn('spense_webhook_log_id');
      table.bigInteger(CustomerSbmTransactionLedger.columnName('customerSpenseTimelineId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmTransactionLedger.table, (table) => {
      table.bigInteger('spense_webhook_log_id').index();
      table.dropColumn(CustomerSbmTransactionLedger.columnName('customerSpenseTimelineId'));
    });
  }
}
