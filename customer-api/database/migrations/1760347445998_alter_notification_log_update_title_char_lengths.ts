import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NotificationLog from 'App/Models/NotificationLog';

export default class AlterNotificationLogUpdateTitleCharLength extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(NotificationLog.table, (table) => {
      table.text(NotificationLog.columnName('title')).alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(NotificationLog.table, (table) => {
      table.string(NotificationLog.columnName('title'), 100).alter();
    });
  }
}
