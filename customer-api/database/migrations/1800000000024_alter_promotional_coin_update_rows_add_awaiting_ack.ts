import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PromotionalCoinUpdateRow from 'App/Models/PromotionalCoinUpdateRow';

export default class AlterPromotionalCoinUpdateRowsAddAwaitingAck extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PromotionalCoinUpdateRow.table, (table) => {
      table.boolean('awaiting_reward_service_ack').notNullable().defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PromotionalCoinUpdateRow.table, (table) => {
      table.dropColumn('awaiting_reward_service_ack');
    });
  }
}
