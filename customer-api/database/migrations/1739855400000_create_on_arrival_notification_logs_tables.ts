import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OnArrivalNotificationLog from 'App/Models/OnArrivalNotificationLog';

export default class CreateOnArrivalNotificationLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(OnArrivalNotificationLog.table, (table) => {
      table.bigIncrements(OnArrivalNotificationLog.columnName('id')).primary();
      table.bigInteger(OnArrivalNotificationLog.columnName('customerId')).index();
      table.bigInteger(OnArrivalNotificationLog.columnName('bookingTransactionId')).index();
      table.string(OnArrivalNotificationLog.columnName('notificationType'), 100).index();
      table.string(OnArrivalNotificationLog.columnName('notificationId'), 100);
      table.jsonb(OnArrivalNotificationLog.columnName('payload'));
      table.boolean(OnArrivalNotificationLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(OnArrivalNotificationLog.columnName('processedAt'));
      table.string(OnArrivalNotificationLog.columnName('processingStatus'), 100).index();
      table.boolean(OnArrivalNotificationLog.columnName('error')).defaultTo(false).index();
      table.dateTime(OnArrivalNotificationLog.columnName('errorAt'));
      table.text(OnArrivalNotificationLog.columnName('errorDetails'));
      table.integer(OnArrivalNotificationLog.columnName('retryCount')).defaultTo(0);

      table.dateTime(OnArrivalNotificationLog.columnName('createdAt')).index();
      table.dateTime(OnArrivalNotificationLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(OnArrivalNotificationLog.table);
  }
}
