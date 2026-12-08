import SmsTemplate from '#models/sms_template';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class CreateSmsTemplatesTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(SmsTemplate.table, (table) => {
      table.string(SmsTemplate.columnName('id')).primary();
      table.string(SmsTemplate.columnName('name')).notNullable().unique();
      table.string(SmsTemplate.columnName('dltTemplateId')).notNullable();
      table.text(SmsTemplate.columnName('text')).notNullable();
      table.boolean(SmsTemplate.columnName('isActive')).notNullable().defaultTo(true);

      table.timestamp(SmsTemplate.columnName('createdAt'), { useTz: true }).defaultTo(this.now());
      table.timestamp(SmsTemplate.columnName('updatedAt'), { useTz: true }).defaultTo(this.now());
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(SmsTemplate.table);
  }
}
