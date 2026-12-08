import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

export default class AlterSbmCustomerDetail extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.boolean(SbmCustomerDetail.columnName('isSummaryReprocessed')).defaultTo(false).index();
      table.boolean(SbmCustomerDetail.columnName('isTransactionLedgerReprocessed')).defaultTo(false).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dropColumn(SbmCustomerDetail.columnName('isSummaryReprocessed'));
      table.dropColumn(SbmCustomerDetail.columnName('isTransactionLedgerReprocessed'));
    });
  }
}
