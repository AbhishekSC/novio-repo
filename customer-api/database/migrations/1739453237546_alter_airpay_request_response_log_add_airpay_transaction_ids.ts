import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentRequestResponseLog from 'App/Models/PaymentRequestResponseLog';

export default class AlterAirpayRequestResponseLogAddAirpayTransactionId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PaymentRequestResponseLog.table, (table) => {
      table.bigInteger(PaymentRequestResponseLog.columnName('transactionId')).nullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PaymentRequestResponseLog.table, (table) => {
      table.dropColumn(PaymentRequestResponseLog.columnName('transactionId'));
    });
  }
}
