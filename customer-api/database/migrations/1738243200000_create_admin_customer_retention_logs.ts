import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import AdminCustomerRetentionLog from 'App/Models/AdminCustomerRetentionLog';

export default class CreateAdminCustomerRetentionLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(AdminCustomerRetentionLog.table, (table) => {
      table.bigInteger(AdminCustomerRetentionLog.columnName('id')).primary();
      table.bigInteger(AdminCustomerRetentionLog.columnName('customerId')).index();
      table.bigInteger(AdminCustomerRetentionLog.columnName('adminId')).index();
      table.string(AdminCustomerRetentionLog.columnName('ipAddress'), 50);
      table.string(AdminCustomerRetentionLog.columnName('retentionChannel'), 50);
      table.dateTime(AdminCustomerRetentionLog.columnName('createdAt')).index();
      table.dateTime(AdminCustomerRetentionLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(AdminCustomerRetentionLog.table);
  }
}
