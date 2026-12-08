import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Faq from 'App/Models/Faq';

export default class Faqs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Faq.table, (table) => {
      table.bigInteger(Faq.columnName('id')).primary();

      table.string(Faq.columnName('entityName')).notNullable();
      table.string(Faq.columnName('entityId'), 100).index();
      table.string(Faq.columnName('question'), 200).notNullable();
      table.text(Faq.columnName('answer')).notNullable();
      table.integer(Faq.columnName('order')).notNullable();
      table.boolean(Faq.columnName('isActive')).notNullable();

      table.dateTime(Faq.columnName('createdAt')).index();
      table.dateTime(Faq.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Faq.table);
  }
}
