import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import GoogleAdsConversionsEventLog from 'App/Models/GoogleAdsConversionsEventLog';

export default class CreateGoogleAdsConversionsEventLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(GoogleAdsConversionsEventLog.table, (table) => {
      table.bigInteger(GoogleAdsConversionsEventLog.columnName('id')).primary().notNullable();
      table.bigInteger(GoogleAdsConversionsEventLog.columnName('customerId')).index();

      table.string(GoogleAdsConversionsEventLog.columnName('eventName'));
      table.string(GoogleAdsConversionsEventLog.columnName('gclId'));
      table.float(GoogleAdsConversionsEventLog.columnName('conversionValue'));
      table.string(GoogleAdsConversionsEventLog.columnName('lenderId'));

      table.timestamp(GoogleAdsConversionsEventLog.columnName('createdAt')).index();
      table.timestamp(GoogleAdsConversionsEventLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(GoogleAdsConversionsEventLog.table);
  }
}
