import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class AlterCustomersAddBureauReportPdfGenerated extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.boolean(Customer.columnName('isBureauReportPdfGenerated')).defaultTo(false).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dropColumn(Customer.columnName('isBureauReportPdfGenerated'));
    });
  }
}
