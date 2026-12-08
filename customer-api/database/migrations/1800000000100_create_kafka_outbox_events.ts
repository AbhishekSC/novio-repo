import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import KafkaOutboxEvent from 'App/Models/KafkaOutboxEvent';

export default class CreateKafkaOutboxEvents extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(KafkaOutboxEvent.table, (table) => {
      table.bigInteger(KafkaOutboxEvent.columnName('id')).primary();
      table.bigInteger(KafkaOutboxEvent.columnName('paymentTransactionId')).index();
      table.string(KafkaOutboxEvent.columnName('topic')).notNullable().index();
      table.jsonb(KafkaOutboxEvent.columnName('payload')).notNullable();
      table.boolean(KafkaOutboxEvent.columnName('published')).notNullable().defaultTo(false).index();
      table.timestamp(KafkaOutboxEvent.columnName('publishedAt'));
      table.boolean(KafkaOutboxEvent.columnName('error')).notNullable().defaultTo(false).index();
      table.timestamp(KafkaOutboxEvent.columnName('errorAt'));
      table.jsonb(KafkaOutboxEvent.columnName('errorDetails'));
      table.integer(KafkaOutboxEvent.columnName('retryCount')).notNullable().defaultTo(0).index();

      table.timestamp(KafkaOutboxEvent.columnName('createdAt')).index();
      table.timestamp(KafkaOutboxEvent.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(KafkaOutboxEvent.table);
  }
}
