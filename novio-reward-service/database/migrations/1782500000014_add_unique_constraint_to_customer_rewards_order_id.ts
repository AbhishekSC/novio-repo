import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_customer_rewards';

  async up(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.unique(['order_id']);
    });
  }

  async down(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['order_id']);
    });
  }
}
