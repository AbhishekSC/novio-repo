import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_reward_redemption_block_lists';

  async up(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.unique(['customer_id']);
    });
  }

  async down(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['customer_id']);
    });
  }
}
