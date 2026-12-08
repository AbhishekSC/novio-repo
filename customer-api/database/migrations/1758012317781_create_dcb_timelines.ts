import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbTimeline from 'App/Models/DcbTimeline';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DcbTimeline.table, (table) => {
      table.bigInteger(DcbTimeline.columnName('id')).primary();
      table.bigInteger(DcbTimeline.columnName('customerId')).index().notNullable();
      table.string(DcbTimeline.columnName('eventName'), 100).index();
      table.jsonb(DcbTimeline.columnName('response'));
      table.string(DcbTimeline.columnName('status'));
      table.string(DcbTimeline.columnName('subStatus'));

      table.datetime(DcbTimeline.columnName('createdAt')).index().notNullable();
      table.datetime(DcbTimeline.columnName('updatedAt')).index().notNullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DcbTimeline.table);
  }
}
