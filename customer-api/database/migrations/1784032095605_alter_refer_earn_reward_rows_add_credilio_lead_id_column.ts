import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferEarnRewardRow from 'App/Models/ReferEarnRewardRow';

export default class AlterReferEarnRewardRowsAddCredilioLeadIdColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ReferEarnRewardRow.table, (table) => {
      table.bigInteger(ReferEarnRewardRow.columnName('credilioLeadId'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ReferEarnRewardRow.table, (table) => {
      table.dropColumn(ReferEarnRewardRow.columnName('credilioLeadId'));
    });
  }
}
