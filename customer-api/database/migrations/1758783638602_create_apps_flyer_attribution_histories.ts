import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import AppsFlyerAttributionHistory from 'App/Models/AppsFlyerAttributionHistory';

export default class CreateAppsFlyerAttributionHistory extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(AppsFlyerAttributionHistory.table, (table) => {
      table.bigInteger(AppsFlyerAttributionHistory.columnName('id')).primary();
      table.bigInteger(AppsFlyerAttributionHistory.columnName('customerId')).index();
      table.string(AppsFlyerAttributionHistory.columnName('lenderId')).index();
      table.string(AppsFlyerAttributionHistory.columnName('utmSource'));
      table.string(AppsFlyerAttributionHistory.columnName('utmCampaign'));
      table.string(AppsFlyerAttributionHistory.columnName('referrer'));
      table.dateTime(AppsFlyerAttributionHistory.columnName('assignmentDate'));
      table.string(AppsFlyerAttributionHistory.columnName('source'), 100).index();
      table.dateTime(AppsFlyerAttributionHistory.columnName('createdAt')).index();
      table.dateTime(AppsFlyerAttributionHistory.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(AppsFlyerAttributionHistory.table);
  }
}
