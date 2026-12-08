import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauRequestResponseLog from 'App/Models/BureauRequestResponseLog';

export default class CreateBureauRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BureauRequestResponseLog.table, (table) => {
      table.boolean(BureauRequestResponseLog.columnName('consent'));
      table.dateTime(BureauRequestResponseLog.columnName('consentDate'));
      table.bigInteger(BureauRequestResponseLog.columnName('customerId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BureauRequestResponseLog.table, (table) => {
      table.dropColumn(BureauRequestResponseLog.columnName('consent'));
      table.dropColumn(BureauRequestResponseLog.columnName('consentDate'));
      table.dropColumn(BureauRequestResponseLog.columnName('customerId'));
    });
  }
}
