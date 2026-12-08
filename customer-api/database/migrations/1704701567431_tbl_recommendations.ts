import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Recommendation from 'App/Models/Recommendation';

export default class CreateRecommendation extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Recommendation.table, (table) => {
      table.bigInteger(Recommendation.columnName('id')).primary();
      table.bigInteger(Recommendation.columnName('customerId')).notNullable().index();
      table.string(Recommendation.columnName('productId'), 50).notNullable();
      table.jsonb(Recommendation.columnName('recommendation')).notNullable();
      table.dateTime(Recommendation.columnName('createdAt')).index();
      table.dateTime(Recommendation.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Recommendation.table);
  }
}
