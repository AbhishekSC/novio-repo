import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsVelocityLog from 'App/Models/RewardsVelocityLog';

export default class CreateRewardsVelocityCheckLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardsVelocityLog.table, (table) => {
      table.bigInteger(RewardsVelocityLog.columnName('id')).primary();
      table.bigInteger(RewardsVelocityLog.columnName('customerId')).notNullable().index();
      table.string(RewardsVelocityLog.columnName('voucherId')).notNullable().index();
      table.string(RewardsVelocityLog.columnName('level')).notNullable();
      table.string(RewardsVelocityLog.columnName('reason')).notNullable();
      table.integer(RewardsVelocityLog.columnName('limit'));
      table.integer(RewardsVelocityLog.columnName('count'));

      table.string(RewardsVelocityLog.columnName('timeframe')).notNullable();
      table.dateTime(RewardsVelocityLog.columnName('createdAt')).index();
      table.dateTime(RewardsVelocityLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardsVelocityLog.table);
  }
}
