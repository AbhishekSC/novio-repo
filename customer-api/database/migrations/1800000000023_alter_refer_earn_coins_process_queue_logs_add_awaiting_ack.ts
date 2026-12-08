import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferEarnCoinsProcessQueueLog from 'App/Models/ReferEarnCoinsProcessQueueLog';

export default class AlterReferEarnCoinsProcessQueueLogsAddAwaitingAck extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ReferEarnCoinsProcessQueueLog.table, (table) => {
      table.boolean('awaiting_reward_service_ack').notNullable().defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ReferEarnCoinsProcessQueueLog.table, (table) => {
      table.dropColumn('awaiting_reward_service_ack');
    });
  }
}
