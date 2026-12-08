import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_idempotency_keys';

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable().index();
      table.string('idempotency_key', 100).notNullable().index();
      table.string('request_type', 50).notNullable().index();
      table.string('reference_id', 50).notNullable().index();
      table.string('processing_status', 50).nullable().index();
      table.jsonb('response_data').nullable();
      table.integer('response_status_code').nullable();
      table.timestamp('expires_at', { useTz: true }).notNullable();
      table.timestamp('created_at', { useTz: true }).notNullable().index();
      table.timestamp('updated_at', { useTz: true }).notNullable().index();
      table.unique(['customer_id', 'request_type', 'idempotency_key']);
    });
  }

  public async down() {
    this.schema.dropTable(this.tableName);
  }
}
