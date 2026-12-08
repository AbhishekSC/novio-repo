import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Recommendation from 'App/Models/Recommendation';

export default class AlterRecommendationAddNotRecommendation extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Recommendation.table, (table) => {
      table.jsonb(Recommendation.columnName('notRecommendedList')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Recommendation.table, (table) => {
      table.dropColumn(Recommendation.columnName('notRecommendedList'));
    });
  }
}
