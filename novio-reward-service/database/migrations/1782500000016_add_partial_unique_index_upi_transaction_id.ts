import { BaseSchema } from '@adonisjs/lucid/schema'

// UPI-earn crediting only had an app-level check-before-create on
// (customerId, upiTransactionId, type=CREDIT) — race-prone under concurrent
// duplicate deliveries. A plain unique constraint on upi_transaction_id alone
// would wrongly forbid a legitimate later DEBIT/refund row from reusing the
// same reference, so this is a partial index matching exactly the scope the
// app-level check already uses.
const INDEX_NAME = 'tbl_rewards_transactions_customer_upi_credit_unique'

export default class extends BaseSchema {
  async up(): Promise<void> {
    this.schema.raw(
      `create unique index ${INDEX_NAME} on tbl_rewards_transactions (customer_id, upi_transaction_id) where (type = 'CREDIT' and is_deleted = false and upi_transaction_id is not null)`
    )
  }

  async down(): Promise<void> {
    this.schema.raw(`drop index if exists ${INDEX_NAME}`)
  }
}
