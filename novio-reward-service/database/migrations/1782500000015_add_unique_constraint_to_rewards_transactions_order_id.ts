import { BaseSchema } from '@adonisjs/lucid/schema'

// Duplicate purchase requests (double-tap, retried HTTP call) could
// previously create two HOLD transactions for the same order_id — nothing
// enforced uniqueness. Postgres unique indexes ignore NULLs, so this is safe
// for every other transaction type that leaves order_id null.
export default class extends BaseSchema {
  protected tableName = 'tbl_rewards_transactions'

  async up(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.unique(['order_id'])
    })
  }

  async down(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['order_id'])
    })
  }
}
