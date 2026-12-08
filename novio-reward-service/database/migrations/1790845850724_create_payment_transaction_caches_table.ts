import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'tbl_payment_transaction_cache'

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary()
      
      // The core mapping fields
      table.bigInteger('transaction_id').notNullable().unique()
      table.bigInteger('customer_id').notNullable().index()
      table.string('order_id').notNullable()
      
      // Extracted from JSON meta for fast SUM() queries (Monthly Cap)
      table.string('brand_name').nullable().index()
      table.decimal('denomination', 12, 2).nullable()
      
      // Payment details
      table.decimal('amount', 12, 2).notNullable()
      table.string('product_type').notNullable()
      table.string('transaction_status').notNullable().index() // Indexed for Velocity Check
      table.string('mode_of_payment').nullable()
      table.boolean('is_refunded').defaultTo(false)
      
      // Preserve full payload if needed later
      table.jsonb('meta').nullable()

      // Timestamps mirroring the original PaymentTransaction
      table.timestamp('transaction_date', { useTz: true }).notNullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()
    })
  }

  public async down() {
    this.schema.dropTable(this.tableName)
  }
}