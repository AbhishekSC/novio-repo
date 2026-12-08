import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Counter from 'App/Models/Counter';

export default class Counters extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Counter.table, (table) => {
      table.bigInteger(Counter.columnName('id')).primary();
      table.bigInteger(Counter.columnName('value')).notNullable();
      table.string(Counter.columnName('hash'), 100).notNullable().unique();
      table.jsonb(Counter.columnName('meta')).notNullable();

      table.dateTime(Counter.columnName('createdAt')).index();
      table.dateTime(Counter.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Counter.table);
  }
}
