import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferEarnRewardRow from 'App/Models/ReferEarnRewardRow';

export default class AlterReferEarnRowAddColumnComment extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ReferEarnRewardRow.table, (table) => {
      table.string(ReferEarnRewardRow.columnName('comment'), 255);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ReferEarnRewardRow.table, (table) => {
      table.dropColumn(ReferEarnRewardRow.columnName('comment'));
    });
  }
}
