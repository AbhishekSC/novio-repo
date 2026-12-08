import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobVkycWebhookToken from 'App/Models/IobVkycWebhookToken';

export default class CreateIobVkycWebhookTokens extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobVkycWebhookToken.table, (table) => {
      table.bigInteger(IobVkycWebhookToken.columnName('id')).primary();
      table.string(IobVkycWebhookToken.columnName('token'), 64).notNullable().unique();
      table.dateTime(IobVkycWebhookToken.columnName('expiresAt'));

      table.dateTime(IobVkycWebhookToken.columnName('createdAt')).index();
      table.dateTime(IobVkycWebhookToken.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobVkycWebhookToken.table);
  }
}
