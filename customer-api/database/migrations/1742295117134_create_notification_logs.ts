import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NotificationLog from 'App/Models/NotificationLog';

export default class CreateNotificationLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(NotificationLog.table, (table) => {
      table.bigInteger(NotificationLog.columnName('id')).primary();
      table.bigInteger(NotificationLog.columnName('customerId')).notNullable().index();
      table.string(NotificationLog.columnName('template'), 100).notNullable().index();
      table.string(NotificationLog.columnName('token'), 250).notNullable().index();
      table.string(NotificationLog.columnName('deviceId'), 50).index();
      table.string(NotificationLog.columnName('title'), 100);
      table.string(NotificationLog.columnName('body'), 250);
      table.string(NotificationLog.columnName('imageUrl'), 200);
      table.jsonb(NotificationLog.columnName('data'));
      table.jsonb(NotificationLog.columnName('params'));
      table.boolean(NotificationLog.columnName('sent')).defaultTo(false).index();
      table.timestamp(NotificationLog.columnName('sentAt'));
      table.text(NotificationLog.columnName('responseRaw'));
      table.string(NotificationLog.columnName('response'));
      table.boolean(NotificationLog.columnName('error')).defaultTo(false);
      table.timestamp(NotificationLog.columnName('errorAt'));
      table.text(NotificationLog.columnName('errorDetails'));

      table.dateTime(NotificationLog.columnName('createdAt')).index();
      table.dateTime(NotificationLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(NotificationLog.table);
  }
}
