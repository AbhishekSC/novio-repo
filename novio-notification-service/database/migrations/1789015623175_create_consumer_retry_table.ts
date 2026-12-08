import ConsumerRetry from '#models/consumer_retry';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class CreateConsumerRetryTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(ConsumerRetry.table, (table) => {
      table.string(ConsumerRetry.columnName('id')).primary();
      table.string(ConsumerRetry.columnName('novioCode'), 25).notNullable().index();
      table.jsonb(ConsumerRetry.columnName('payload'));
      table.string(ConsumerRetry.columnName('topic'), 150).index();
      table.text(ConsumerRetry.columnName('errorDetail'));
      table.boolean(ConsumerRetry.columnName('error')).defaultTo(false);
      table.integer(ConsumerRetry.columnName('retryCount')).index().defaultTo(0);
      table.timestamp(ConsumerRetry.columnName('nextRetryAt')).index();

      table.timestamp(ConsumerRetry.columnName('createdAt'), { useTz: true }).index().defaultTo(this.now());
      table.timestamp(ConsumerRetry.columnName('updatedAt'), { useTz: true }).defaultTo(this.now());
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(ConsumerRetry.table);
  }
}
