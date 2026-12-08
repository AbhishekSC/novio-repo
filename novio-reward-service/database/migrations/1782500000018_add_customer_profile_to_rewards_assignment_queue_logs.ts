import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'tbl_rewards_assignment_queue_logs'

  async up(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('customer_name').nullable()
      table.string('mobile_number').nullable()
    })
  }

  async down(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('customer_name')
      table.dropColumn('mobile_number')
    })
  }
}
