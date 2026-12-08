import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import EmailLog from 'App/Models/EmailLog';

export default class EmailLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(EmailLog.table, (table) => {
      table.bigInteger(EmailLog.columnName('id')).primary().index();
      table.string(EmailLog.columnName('template'), 100).notNullable().index();
      table.string(EmailLog.columnName('email'), 500).notNullable().index();
      table.string(EmailLog.columnName('subject'), 200).index();
      table.text(EmailLog.columnName('html'));
      table.text(EmailLog.columnName('text'));
      table.jsonb(EmailLog.columnName('params')).index();
      table.boolean(EmailLog.columnName('sent')).defaultTo(false);
      table.timestamp(EmailLog.columnName('sentAt'));
      table.text(EmailLog.columnName('responseRaw'));
      table.jsonb(EmailLog.columnName('response'));
      table.boolean(EmailLog.columnName('error')).defaultTo(false);
      table.timestamp(EmailLog.columnName('errorAt'));
      table.text(EmailLog.columnName('errorDetails'));
      table.timestamp(EmailLog.columnName('createdAt'));
      table.timestamp(EmailLog.columnName('updatedAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(EmailLog.table);
  }
}
