import WhatsappOptinLog from '#models/whatsapp_optin_log';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class CreateWhatsappOptinLogsTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(WhatsappOptinLog.table, (table) => {
      table.string(WhatsappOptinLog.columnName('id')).primary();
      table.string(WhatsappOptinLog.columnName('mobile')).notNullable().unique();
      table.boolean(WhatsappOptinLog.columnName('optedIn')).notNullable().defaultTo(false);
      table.timestamp(WhatsappOptinLog.columnName('optedInAt'), { useTz: true }).nullable();
      table.text(WhatsappOptinLog.columnName('response')).nullable();
      table.boolean(WhatsappOptinLog.columnName('error')).notNullable().defaultTo(false);
      table.timestamp(WhatsappOptinLog.columnName('errorAt'), { useTz: true }).nullable();
      table.text(WhatsappOptinLog.columnName('errorDetails')).nullable();

      table.timestamp(WhatsappOptinLog.columnName('createdAt'), { useTz: true }).defaultTo(this.now());
      table.timestamp(WhatsappOptinLog.columnName('updatedAt'), { useTz: true }).defaultTo(this.now());
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(WhatsappOptinLog.table);
  }
}
