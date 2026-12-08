import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpenseWebhookEventMaster from 'App/Models/SpenseWebhookEventMaster';

export default class CreateSpenseWebhookEventMaster extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SpenseWebhookEventMaster.table, (table) => {
      table.bigInteger(SpenseWebhookEventMaster.columnName('id')).primary();
      table.string(SpenseWebhookEventMaster.columnName('name')).notNullable().index();

      table.dateTime(SpenseWebhookEventMaster.columnName('createdAt')).index();
      table.dateTime(SpenseWebhookEventMaster.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SpenseWebhookEventMaster.table);
  }
}
