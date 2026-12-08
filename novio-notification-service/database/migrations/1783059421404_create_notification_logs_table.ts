import NotificationLog from '#models/notification_log';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class CreateNotificationLogsTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(NotificationLog.table, (table) => {
      table.string(NotificationLog.columnName('id'), 25).primary();
      table.string(NotificationLog.columnName('eventId'), 50);
      table.string(NotificationLog.columnName('idempotencyKey'), 50).index();
      table.string(NotificationLog.columnName('channel'), 50).index();
      table.string(NotificationLog.columnName('status'), 50).index();
      table.string(NotificationLog.columnName('type'), 50).index();
      table.string(NotificationLog.columnName('novioCode'), 20).notNullable().index();
      table.bigInteger(NotificationLog.columnName('timestamp')).index();
      table.integer(NotificationLog.columnName('version')).nullable();
      table.jsonb(NotificationLog.columnName('request'));
      table.jsonb(NotificationLog.columnName('response'));
      table.text(NotificationLog.columnName('requestRaw'));
      table.text(NotificationLog.columnName('responseRaw'));
      table.text(NotificationLog.columnName('errorDetails'));
      table.integer(NotificationLog.columnName('responseTime')).nullable();
      table.integer(NotificationLog.columnName('retryCount')).index().defaultTo(0);
      table.timestamp(NotificationLog.columnName('nextRetryAt')).index();
      table.jsonb(NotificationLog.columnName('meta'));

      table.timestamp(NotificationLog.columnName('createdAt'), { useTz: true }).notNullable();
      table.timestamp(NotificationLog.columnName('updatedAt'), { useTz: true }).notNullable();
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(NotificationLog.table);
  }
}
