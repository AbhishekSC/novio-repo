import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import EmailTemplate from 'App/Models/EmailTemplate';

export default class EmailTemplates extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(EmailTemplate.table, (table) => {
      table.bigInteger(EmailTemplate.columnName('id')).primary().index();
      table.string(EmailTemplate.columnName('name'), 50).unique().index();
      table.boolean(EmailTemplate.columnName('isActive')).defaultTo(true);
      table.timestamp(EmailTemplate.columnName('createdAt'));
      table.timestamp(EmailTemplate.columnName('updatedAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(EmailTemplate.table);
  }
}
