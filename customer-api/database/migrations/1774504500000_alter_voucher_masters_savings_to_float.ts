import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import VoucherMaster from 'App/Models/VoucherMaster';

export default class AlterVoucherMastersSavingsToFloat extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(VoucherMaster.table, (table) => {
      table.double(VoucherMaster.columnName('savings')).notNullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(VoucherMaster.table, (table) => {
      table.integer(VoucherMaster.columnName('savings')).notNullable().alter();
    });
  }
}
