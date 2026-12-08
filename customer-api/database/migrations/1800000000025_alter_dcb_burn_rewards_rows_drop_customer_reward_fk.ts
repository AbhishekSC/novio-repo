import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbBurnRewardsRow from 'App/Models/DcbBurnRewardsRow';

// customer_reward_id used to always reference a local CustomerReward row.
// The Airpay auto-assigned-reward flow has migrated to novio-reward-service,
// so this now carries reward-service's own CustomerReward id (a plain
// informational reference, same treatment as reward_transaction_id in
// 1800000000021) — the local FK made every real value fail with a foreign
// key violation, since it can never match anything in this table.
export default class AlterDcbBurnRewardsRowsDropCustomerRewardFk extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DcbBurnRewardsRow.table, (table) => {
      table.dropForeign([DcbBurnRewardsRow.columnName('customerRewardId')]);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(DcbBurnRewardsRow.table, (table) => {
      table
        .foreign(DcbBurnRewardsRow.columnName('customerRewardId'))
        .references('id')
        .inTable('tbl_customer_rewards')
        .onDelete('SET NULL');
    });
  }
}
