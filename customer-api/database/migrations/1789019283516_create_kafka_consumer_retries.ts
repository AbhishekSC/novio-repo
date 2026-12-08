import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import KafkaConsumerRetry from 'App/Models/KafkaConsumerRetry';

export default class CreateKafkaConsumerRetries extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(KafkaConsumerRetry.table, (table) => {
      table.bigInteger(KafkaConsumerRetry.columnName('id')).primary();
      table.string(KafkaConsumerRetry.columnName('novioCode'), 25).index();
      table.string(KafkaConsumerRetry.columnName('topic'), 150).notNullable().index();
      table.jsonb(KafkaConsumerRetry.columnName('payload')).notNullable();
      table.boolean(KafkaConsumerRetry.columnName('error')).defaultTo(true).index();
      table.jsonb(KafkaConsumerRetry.columnName('errorDetails'));
      table.integer(KafkaConsumerRetry.columnName('retryCount')).defaultTo(0).index();
      table.timestamp(KafkaConsumerRetry.columnName('nextRetryAt')).index();

      table.timestamp(KafkaConsumerRetry.columnName('createdAt')).index();
      table.timestamp(KafkaConsumerRetry.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(KafkaConsumerRetry.table);
  }
}
