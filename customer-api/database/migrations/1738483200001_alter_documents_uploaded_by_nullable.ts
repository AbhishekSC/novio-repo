import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Document from 'App/Models/Document';

export default class AlterDocumentsUploadedByNullable extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Document.table, (table) => {
      table.bigInteger(Document.columnName('uploadedBy')).nullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Document.table, (table) => {
      table.bigInteger(Document.columnName('uploadedBy')).notNullable().alter();
    });
  }
}
