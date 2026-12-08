import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardMilestone from 'App/Models/RewardMilestone';

export default class CreateRewardMilestones extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardMilestone.table, (table) => {
      table.bigInteger(RewardMilestone.columnName('id')).primary().index();
      table.bigInteger(RewardMilestone.columnName('customerId')).notNullable().index();
      table.string(RewardMilestone.columnName('tier')).notNullable().index();
      table.boolean(RewardMilestone.columnName('isPromoCoinsAdded')).notNullable().defaultTo(false);
      table.boolean(RewardMilestone.columnName('isCompleted')).notNullable().defaultTo(false).index();
      table.dateTime(RewardMilestone.columnName('milestoneCreationDate')).notNullable().index();
      table.jsonb(RewardMilestone.columnName('milestones')).notNullable();
      table.dateTime(RewardMilestone.columnName('createdAt')).index();
      table.dateTime(RewardMilestone.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardMilestone.table);
  }
}
