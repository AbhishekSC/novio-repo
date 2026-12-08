import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbBurnRewardsRow from 'App/Models/DcbBurnRewardsRow';

// reward_transaction_id used to always reference a local RewardsTransaction
// row. Voucher-purchase BURN has migrated to novio-reward-service, so rows
// created from that flow now carry a cross-service id the local FK can never
// resolve. Only OnArrival still creates rows with a genuinely local id, but
// the column itself doesn't need a DB-level FK to stay correct for that case.
export default class AlterDcbBurnRewardsRowsDropRewardTransactionFk extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DcbBurnRewardsRow.table, (table) => {
      table.dropForeign([DcbBurnRewardsRow.columnName('rewardTransactionId')]);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(DcbBurnRewardsRow.table, (table) => {
      table
        .foreign(DcbBurnRewardsRow.columnName('rewardTransactionId'))
        .references('id')
        .inTable('tbl_rewards_transactions')
        .onDelete('CASCADE');
    });
  }
}
