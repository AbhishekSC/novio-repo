import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IdempotencyKey from 'App/Models/IdempotencyKey';

export default class CreateIdempotencyKey extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IdempotencyKey.table, (table) => {
      table.bigIncrements(IdempotencyKey.columnName('id')).primary();
      table.bigInteger(IdempotencyKey.columnName('customerId')).notNullable().index();
      table.string(IdempotencyKey.columnName('idempotencyKey'), 100).notNullable().index();
      table.string(IdempotencyKey.columnName('requestType'), 50).notNullable().index();
      table.string(IdempotencyKey.columnName('referenceId'), 50).notNullable().index();
      table.jsonb(IdempotencyKey.columnName('responseData'));
      table.integer(IdempotencyKey.columnName('responseStatusCode'));
      table.dateTime(IdempotencyKey.columnName('expiresAt')).notNullable();
      table.dateTime(IdempotencyKey.columnName('createdAt')).index();
      table.dateTime(IdempotencyKey.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IdempotencyKey.table);
  }
}
