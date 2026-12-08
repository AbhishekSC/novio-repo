import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PanDetail from 'App/Models/PanDetail';

export default class CreatePanDetail extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PanDetail.table, (table) => {
      table.bigInteger(PanDetail.columnName('id')).primary();
      table.string(PanDetail.columnName('pan'), 10).notNullable().unique();
      table.jsonb(PanDetail.columnName('identityResponse'));
      table.jsonb(PanDetail.columnName('panResponse'));

      table.dateTime(PanDetail.columnName('createdAt')).index();
      table.dateTime(PanDetail.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PanDetail.table);
  }
}
