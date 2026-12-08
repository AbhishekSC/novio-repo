import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_payment_transaction_cache';

  public async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('payment_gateway').nullable();
    });
  }

  public async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('payment_gateway');
    });
  }
}
