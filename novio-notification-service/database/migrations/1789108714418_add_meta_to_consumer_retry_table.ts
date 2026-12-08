import ConsumerRetry from '#models/consumer_retry';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class AddMetaToConsumerRetryTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.alterTable(ConsumerRetry.table, (table) => {
      table.jsonb(ConsumerRetry.columnName('meta'));
    });
  }

  async down(): Promise<void> {
    this.schema.alterTable(ConsumerRetry.table, (table) => {
      table.dropColumn(ConsumerRetry.columnName('meta'));
    });
  }
}
