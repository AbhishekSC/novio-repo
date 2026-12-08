import EmailTemplate from '#models/email_template';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class CreateEmailTemplatesTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(EmailTemplate.table, (table) => {
      table.string(EmailTemplate.columnName('id')).primary();
      table.string(EmailTemplate.columnName('name')).notNullable().unique();
      table.boolean(EmailTemplate.columnName('isActive')).notNullable().defaultTo(true);

      table.timestamp(EmailTemplate.columnName('createdAt'), { useTz: true }).defaultTo(this.now());
      table.timestamp(EmailTemplate.columnName('updatedAt'), { useTz: true }).defaultTo(this.now());
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(EmailTemplate.table);
  }
}
