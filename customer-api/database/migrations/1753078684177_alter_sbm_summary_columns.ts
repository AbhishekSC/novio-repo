import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.dropColumn('total_reward_coins_earned');
      table.dropColumn('promotional_reward_coins');
      table.dropColumn('sbm_reward_coins');
      table.dropColumn('total_used_reward_coins');
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.integer('total_reward_coins_earned');
      table.integer('promotional_reward_coins');
      table.integer('sbm_reward_coins');
      table.integer('total_used_reward_coins');
    });
  }
}
