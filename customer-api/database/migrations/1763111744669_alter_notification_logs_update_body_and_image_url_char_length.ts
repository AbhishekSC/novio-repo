import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NotificationLog from 'App/Models/NotificationLog';

export default class AlterNotificationLogUpdateBodyAndImageUrlCharLength extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(NotificationLog.table, (table) => {
      table.text(NotificationLog.columnName('body')).alter();
      table.text(NotificationLog.columnName('imageUrl')).alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(NotificationLog.table, (table) => {
      table.string(NotificationLog.columnName('body'), 100).alter();
      table.string(NotificationLog.columnName('imageUrl'), 100).alter();
    });
  }
}
