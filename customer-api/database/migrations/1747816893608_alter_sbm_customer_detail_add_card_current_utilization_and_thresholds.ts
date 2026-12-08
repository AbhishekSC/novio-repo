import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

export default class AlterSbmCustomerDetailAddCardCurrentUtilizationAndThresholds extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.bigInteger(SbmCustomerDetail.columnName('creditCardThreshold'));
      table.bigInteger(SbmCustomerDetail.columnName('creditCardUtilization'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dropColumn(SbmCustomerDetail.columnName('creditCardThreshold'));
      table.dropColumn(SbmCustomerDetail.columnName('creditCardUtilization'));
    });
  }
}
