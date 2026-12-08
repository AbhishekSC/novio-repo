import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'cron_process_logs';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.string('id', 20).primary();
      table.string('process_name', 100).index().notNullable();
      table.string('process_id', 50).index().notNullable();
      table.enum('status', ['pending', 'running', 'success', 'failed'], {
        useNative: true,
        enumName: 'cron_status_options',
      });
      table.jsonb('meta').nullable();
      table.jsonb('error_details').nullable();
      table.timestamp('created_at');
      table.timestamp('updated_at');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
