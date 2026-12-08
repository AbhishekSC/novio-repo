import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Document from 'App/Models/Document';

export default class Documents extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Document.table, (table) => {
      table.bigInteger(Document.columnName('id')).primary();
      table.string(Document.columnName('type'), 50).notNullable().index();
      table.jsonb(Document.columnName('fileInfo'));
      table.jsonb(Document.columnName('storeInfo'));
      table.jsonb(Document.columnName('meta'));
      table.bigInteger(Document.columnName('uploadedBy')).notNullable().index();

      table.timestamp(Document.columnName('createdAt')).index();
      table.timestamp(Document.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Document.table);
  }
}
