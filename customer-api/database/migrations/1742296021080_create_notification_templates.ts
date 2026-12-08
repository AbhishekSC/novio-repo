import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NotificationTemplate from 'App/Models/NotificationTemplate';

export default class CreateNotificationTemplate extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(NotificationTemplate.table, (table) => {
      table.bigInteger(NotificationTemplate.columnName('id')).primary();
      table.string(NotificationTemplate.columnName('name'), 100).unique().index();
      table.string(NotificationTemplate.columnName('title'), 100);
      table.text(NotificationTemplate.columnName('body')).nullable();
      table.string(NotificationTemplate.columnName('imageUrl'), 200);
      table.boolean(NotificationTemplate.columnName('isActive')).notNullable().index();

      table.dateTime(NotificationTemplate.columnName('createdAt')).index();
      table.dateTime(NotificationTemplate.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(NotificationTemplate.table);
  }
}
