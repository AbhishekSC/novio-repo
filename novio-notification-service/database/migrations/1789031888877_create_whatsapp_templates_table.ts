import WhatsappTemplate from '#models/whatsapp_template';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class CreateWhatsappTemplatesTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(WhatsappTemplate.table, (table) => {
      table.string(WhatsappTemplate.columnName('id')).primary();
      table.string(WhatsappTemplate.columnName('name')).notNullable().unique();
      table.string(WhatsappTemplate.columnName('templateId')).notNullable();
      table.text(WhatsappTemplate.columnName('text')).notNullable();
      table.boolean(WhatsappTemplate.columnName('isActive')).notNullable().defaultTo(true);

      table.timestamp(WhatsappTemplate.columnName('createdAt'), { useTz: true }).defaultTo(this.now());
      table.timestamp(WhatsappTemplate.columnName('updatedAt'), { useTz: true }).defaultTo(this.now());
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(WhatsappTemplate.table);
  }
}
