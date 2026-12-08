import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_rewards_sub_transactions';

  public async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.bigInteger('booking_transaction_id').nullable().index();
    });
  }

  public async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('booking_transaction_id');
    });
  }
}
