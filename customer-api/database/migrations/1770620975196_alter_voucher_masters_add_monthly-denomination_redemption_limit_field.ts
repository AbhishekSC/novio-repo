import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import VoucherMaster from 'App/Models/VoucherMaster';

export default class AlterVoucherMasterAddMonthlyDenominationRedemptionLimitColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(VoucherMaster.table, (table) => {
      table.integer(VoucherMaster.columnName('monthlyDenominationRedemptionLimit')).defaultTo(0);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(VoucherMaster.table, (table) => {
      table.dropColumn(VoucherMaster.columnName('monthlyDenominationRedemptionLimit'));
    });
  }
}
