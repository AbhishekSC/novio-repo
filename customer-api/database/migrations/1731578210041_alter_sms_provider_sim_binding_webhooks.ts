import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import SmsProviderSimBindingWebhook from 'App/Models/SmsProviderSimBindingWebhook';

export default class CreateAlterRoleAddMis extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SmsProviderSimBindingWebhook.table, (table) => {
      table.text(SmsProviderSimBindingWebhook.columnName('content')).alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SmsProviderSimBindingWebhook.table, (table) => {
      table.dropColumn(SmsProviderSimBindingWebhook.columnName('content'));
    });
  }
}
