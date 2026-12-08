import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import VoucherMaster from 'App/Models/VoucherMaster';

export default class AlterVoucherMastersAddVoucherCardBanner extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(VoucherMaster.table, (table) => {
      table.string(VoucherMaster.columnName('voucherCardBanner'), 100).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(VoucherMaster.table, (table) => {
      table.dropColumn(VoucherMaster.columnName('voucherCardBanner'));
    });
  }
}
