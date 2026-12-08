import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import SmsLog from 'App/Models/SmsLog';

export default class CreateSmsLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SmsLog.table, (table) => {
      table.bigInteger(SmsLog.columnName('id')).primary();
      table.string(SmsLog.columnName('template'), 100).notNullable();
      table.bigInteger(SmsLog.columnName('mobile')).notNullable().index();
      table.string(SmsLog.columnName('type'), 30).notNullable();
      table.text(SmsLog.columnName('text'));
      table.jsonb(SmsLog.columnName('params'));
      table.string(SmsLog.columnName('provider'), 30);
      table.boolean(SmsLog.columnName('sent')).defaultTo(false);
      table.timestamp(SmsLog.columnName('sentAt'));
      table.text(SmsLog.columnName('responseRaw'));
      table.jsonb(SmsLog.columnName('response'));
      table.boolean(SmsLog.columnName('error')).defaultTo(false);
      table.timestamp(SmsLog.columnName('errorAt'));
      table.text(SmsLog.columnName('errorDetails'));

      table.dateTime(SmsLog.columnName('createdAt')).index();
      table.dateTime(SmsLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SmsLog.table);
  }
}
