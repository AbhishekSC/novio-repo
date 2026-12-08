import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';

export default class CreateSpenseRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SpenseRequestResponseLog.table, (table) => {
      table.bigInteger(SpenseRequestResponseLog.columnName('id')).primary().notNullable();
      table.bigInteger(SpenseRequestResponseLog.columnName('customerId')).index();
      table.string(SpenseRequestResponseLog.columnName('step')).notNullable().index();
      table.string(SpenseRequestResponseLog.columnName('module'));
      table.jsonb(SpenseRequestResponseLog.columnName('request'));
      table.text(SpenseRequestResponseLog.columnName('requestRaw'));
      table.jsonb(SpenseRequestResponseLog.columnName('response'));
      table.text(SpenseRequestResponseLog.columnName('responseRaw'));
      table.jsonb(SpenseRequestResponseLog.columnName('errorDetails'));
      table.integer(SpenseRequestResponseLog.columnName('responseTime'));

      table.dateTime(SpenseRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(SpenseRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SpenseRequestResponseLog.table);
  }
}
