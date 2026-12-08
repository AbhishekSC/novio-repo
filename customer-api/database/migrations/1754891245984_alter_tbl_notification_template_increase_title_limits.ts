import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NotificationTemplate from 'App/Models/NotificationTemplate';

export default class AlterNotificationTemplateIncreseLimit extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(NotificationTemplate.table, (table) => {
      table.string(NotificationTemplate.columnName('title'), 255).alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(NotificationTemplate.table, (table) => {
      table.string(NotificationTemplate.columnName('title'), 100).alter();
    });
  }
}
