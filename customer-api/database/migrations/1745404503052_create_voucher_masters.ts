import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import VoucherMaster from 'App/Models/VoucherMaster';

export default class CreateVoucherMaster extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(VoucherMaster.table, (table) => {
      table.string(VoucherMaster.columnName('id')).primary();
      table.string(VoucherMaster.columnName('header')).notNullable().index();
      table.string(VoucherMaster.columnName('subHeader')).index();
      table.string(VoucherMaster.columnName('brandName')).notNullable().index();
      table.integer(VoucherMaster.columnName('denomination')).notNullable().index();
      table.boolean(VoucherMaster.columnName('isActive')).notNullable().index();
      table.string(VoucherMaster.columnName('partner')).notNullable().index();
      table.string(VoucherMaster.columnName('productCode')).notNullable().index();
      table.string(VoucherMaster.columnName('uatProductCode')).nullable().index();
      table.string(VoucherMaster.columnName('title')).notNullable();
      table.text(VoucherMaster.columnName('productDescription')).notNullable();
      table.integer(VoucherMaster.columnName('coins')).notNullable().index();
      table.integer(VoucherMaster.columnName('amount')).notNullable().index();
      table.integer(VoucherMaster.columnName('savings')).notNullable().index();
      table.string(VoucherMaster.columnName('logo')).notNullable();
      table.jsonb(VoucherMaster.columnName('termsAndConditions')).notNullable();
      table.jsonb(VoucherMaster.columnName('steps')).notNullable();
      table.string(VoucherMaster.columnName('groupId')).notNullable().index();
      table.string(VoucherMaster.columnName('redemptionLink'), 500).notNullable();
      table.integer(VoucherMaster.columnName('taxAndCharges')).nullable();
      table.string(VoucherMaster.columnName('voucherBanner')).notNullable();
      table.string(VoucherMaster.columnName('category')).notNullable().index();
      table.integer(VoucherMaster.columnName('order')).notNullable().index();
      table.float(VoucherMaster.columnName('costToCredilio')).notNullable().index();

      table.dateTime(VoucherMaster.columnName('createdAt')).index();
      table.dateTime(VoucherMaster.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(VoucherMaster.table);
  }
}
