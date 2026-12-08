import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';

export default class AlterCustomerSbmSummaryIndexes extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.dropIndex(CustomerSbmSummary.columnName('domesticAtmEnabled'));
      table.dropIndex(CustomerSbmSummary.columnName('domesticPosEnabled'));
      table.dropIndex(CustomerSbmSummary.columnName('domesticOnlineEnabled'));
      table.dropIndex(CustomerSbmSummary.columnName('domesticContactlessEnabled'));
      table.dropIndex(CustomerSbmSummary.columnName('internationalAtmEnabled'));
      table.dropIndex(CustomerSbmSummary.columnName('internationalPosEnabled'));
      table.dropIndex(CustomerSbmSummary.columnName('internationalOnlineEnabled'));
      table.dropIndex(CustomerSbmSummary.columnName('internationalContactlessEnabled'));
      table.dropIndex(CustomerSbmSummary.columnName('internationalEnabled'));
      table.dropIndex(CustomerSbmSummary.columnName('totalUtilized'));
      table.dropIndex(CustomerSbmSummary.columnName('availableLimit'));
      table.dropIndex(CustomerSbmSummary.columnName('gender'));
      table.dropIndex(CustomerSbmSummary.columnName('pincode'));
      table.dropIndex(CustomerSbmSummary.columnName('awb'));
      table.dropIndex(CustomerSbmSummary.columnName('dynamicCurrencyConversion'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.index(CustomerSbmSummary.columnName('domesticAtmEnabled'));
      table.index(CustomerSbmSummary.columnName('domesticPosEnabled'));
      table.index(CustomerSbmSummary.columnName('domesticOnlineEnabled'));
      table.index(CustomerSbmSummary.columnName('domesticContactlessEnabled'));
      table.index(CustomerSbmSummary.columnName('internationalAtmEnabled'));
      table.index(CustomerSbmSummary.columnName('internationalPosEnabled'));
      table.index(CustomerSbmSummary.columnName('internationalOnlineEnabled'));
      table.index(CustomerSbmSummary.columnName('internationalContactlessEnabled'));
      table.index(CustomerSbmSummary.columnName('internationalContactlessEnabled'));
      table.index(CustomerSbmSummary.columnName('internationalEnabled'));
      table.index(CustomerSbmSummary.columnName('totalUtilized'));
      table.index(CustomerSbmSummary.columnName('availableLimit'));
      table.index(CustomerSbmSummary.columnName('gender'));
      table.index(CustomerSbmSummary.columnName('pincode'));
      table.index(CustomerSbmSummary.columnName('awb'));
      table.index(CustomerSbmSummary.columnName('dynamicCurrencyConversion'));
    });
  }
}
