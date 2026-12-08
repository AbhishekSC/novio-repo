import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardMilestoneHistory from 'App/Models/RewardMilestoneHistory';

export default class CreateRewardMilestoneHistory extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardMilestoneHistory.table, (table) => {
      table.bigInteger(RewardMilestoneHistory.columnName('id')).primary().index();
      table.bigInteger(RewardMilestoneHistory.columnName('customerId')).notNullable().index();
      table.string(RewardMilestoneHistory.columnName('tier')).notNullable().index();
      table.boolean(RewardMilestoneHistory.columnName('isPromoCoinsAdded')).notNullable().defaultTo(false);
      table.boolean(RewardMilestoneHistory.columnName('isCompleted')).notNullable().defaultTo(false).index();
      table.dateTime(RewardMilestoneHistory.columnName('milestoneCreationDate')).notNullable().index();
      table.jsonb(RewardMilestoneHistory.columnName('milestones')).notNullable();
      table.bigInteger(RewardMilestoneHistory.columnName('earned')).notNullable();
      table.dateTime(RewardMilestoneHistory.columnName('createdAt')).index();
      table.dateTime(RewardMilestoneHistory.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardMilestoneHistory.table);
  }
}
