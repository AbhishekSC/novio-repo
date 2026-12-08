import { BaseSchema } from '@adonisjs/lucid/schema'

// Promo-earned credits (registration bonus, referral, milestone) had no
// idempotency at all — any retry or duplicate event created a second grant.
// This adds a caller-supplied per-grant reference and a partial unique index
// scoped to PROMO_EARNED credits only, so it never blocks other purposes
// from reusing the same string coincidentally.
const INDEX_NAME = 'tbl_rewards_transactions_customer_promo_reference_unique'

export default class extends BaseSchema {
  protected tableName = 'tbl_rewards_transactions'

  async up(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('source_reference', 150).nullable()
    })
    this.schema.raw(
      `create unique index ${INDEX_NAME} on ${this.tableName} (customer_id, source_reference) where (purpose = 'PROMO_EARNED' and is_deleted = false and source_reference is not null)`
    )
  }

  async down(): Promise<void> {
    this.schema.raw(`drop index if exists ${INDEX_NAME}`)
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('source_reference')
    })
  }
}
