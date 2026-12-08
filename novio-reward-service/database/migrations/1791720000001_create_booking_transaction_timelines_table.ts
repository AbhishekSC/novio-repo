import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_booking_transaction_timelines';

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('booking_transaction_id').notNullable().index();
      table.bigInteger('customer_id').notNullable().index();
      table.string('event_type', 50).notNullable().index();
      table.string('status', 50).notNullable();
      table.string('booking_status', 50).notNullable();
      table.jsonb('meta').nullable();
      table.timestamp('created_at', { useTz: true }).notNullable().index();
      table.timestamp('updated_at', { useTz: true }).notNullable().index();
    });
  }

  public async down() {
    this.schema.dropTable(this.tableName);
  }
}
