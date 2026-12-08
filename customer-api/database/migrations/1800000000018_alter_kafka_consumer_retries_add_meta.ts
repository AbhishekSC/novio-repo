import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import KafkaConsumerRetry from 'App/Models/KafkaConsumerRetry';

export default class AlterKafkaConsumerRetriesAddMeta extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(KafkaConsumerRetry.table, (table) => {
      table.jsonb(KafkaConsumerRetry.columnName('meta'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(KafkaConsumerRetry.table, (table) => {
      table.dropColumn(KafkaConsumerRetry.columnName('meta'));
    });
  }
}
