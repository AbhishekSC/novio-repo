import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SingularRequestResponseLog from 'App/Models/SingularRequestResponseLog';

export default class AddCustomerIdToSingularRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SingularRequestResponseLog.table, (table) => {
      table.bigInteger(SingularRequestResponseLog.columnName('customerId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SingularRequestResponseLog.table, (table) => {
      table.dropColumn(SingularRequestResponseLog.columnName('customerId'));
    });
  }
}
