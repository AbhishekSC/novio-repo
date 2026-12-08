import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import EarnedRewardsQueueLog from 'App/Models/EarnedRewardsQueueLog';

export default class AlterEarnedRewardsQueueLogsAddAwaitingAck extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(EarnedRewardsQueueLog.table, (table) => {
      table.boolean('awaiting_reward_service_ack').notNullable().defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(EarnedRewardsQueueLog.table, (table) => {
      table.dropColumn('awaiting_reward_service_ack');
    });
  }
}
