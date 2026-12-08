import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import VoucherMaster from 'App/Models/VoucherMaster';

export default class AlterVoucherMaster extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(VoucherMaster.table, (table) => {
      table.dropIndex(VoucherMaster.columnName('productCode'));
      table.dropIndex(VoucherMaster.columnName('uatProductCode'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(VoucherMaster.table, (table) => {
      table.index(VoucherMaster.columnName('productCode'));
      table.index(VoucherMaster.columnName('uatProductCode'));
    });
  }
}
