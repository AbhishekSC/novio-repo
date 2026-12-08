import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SmsProviderSimBindingWebhook from 'App/Models/SmsProviderSimBindingWebhook';

export default class CreateSmsProviderSimBindingWebhook extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SmsProviderSimBindingWebhook.table, (table) => {
      table.bigInteger(SmsProviderSimBindingWebhook.columnName('id')).primary();

      table.string(SmsProviderSimBindingWebhook.columnName('mobile')).notNullable().index();
      table.string(SmsProviderSimBindingWebhook.columnName('provider'), 50).notNullable();
      table.string(SmsProviderSimBindingWebhook.columnName('content')).index();
      table.bigInteger(SmsProviderSimBindingWebhook.columnName('customerId')).index();

      table.dateTime(SmsProviderSimBindingWebhook.columnName('createdAt')).index();
      table.dateTime(SmsProviderSimBindingWebhook.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SmsProviderSimBindingWebhook.table);
  }
}
