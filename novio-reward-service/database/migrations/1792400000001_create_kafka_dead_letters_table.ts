import { BaseSchema } from '@adonisjs/lucid/schema';

// Closes a real gap in BaseKafkaConsumer.handleMessage: a message whose
// handler throws (or returns false after genuinely trying, not just a
// SKIP LOCKED retry-later case) was never committed, but the NEXT message
// on that same partition commits an offset past it anyway — silently
// skipping it forever on any future restart. Every such failure is now
// durably recorded here before the offset commits, so nothing vanishes
// unrecorded; a stuck hold/cancel/refund becomes a visible, replayable row
// instead of invisible data loss.
export default class extends BaseSchema {
  protected tableName = 'tbl_kafka_dead_letters';

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.string('topic', 150).notNullable().index();
      table.integer('partition').notNullable();
      table.string('offset', 50).notNullable();
      table.jsonb('payload').notNullable();
      table.text('error_details').nullable();
      table.boolean('resolved').notNullable().defaultTo(false).index();
      table.timestamp('resolved_at', { useTz: true }).nullable();
      table.integer('retry_count').notNullable().defaultTo(0);
      table.timestamp('created_at', { useTz: true }).notNullable();
      table.timestamp('updated_at', { useTz: true }).notNullable();
      table.unique(['topic', 'partition', 'offset']);
    });
  }

  public async down() {
    this.schema.dropTable(this.tableName);
  }
}
