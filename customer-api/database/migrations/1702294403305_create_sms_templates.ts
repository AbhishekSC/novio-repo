import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import SmsTemplate from 'App/Models/SmsTemplate';

export default class CreateSmsTemplate extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SmsTemplate.table, (table) => {
      table.bigInteger(SmsTemplate.columnName('id')).primary();
      table.string(SmsTemplate.columnName('name'), 50).unique();
      table.text(SmsTemplate.columnName('text')).notNullable();
      table.string(SmsTemplate.columnName('dltTemplateId'), 40).notNullable();
      table.boolean(SmsTemplate.columnName('isActive')).defaultTo(true);

      table.dateTime(SmsTemplate.columnName('createdAt')).index();
      table.dateTime(SmsTemplate.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SmsTemplate.table);
  }
}
