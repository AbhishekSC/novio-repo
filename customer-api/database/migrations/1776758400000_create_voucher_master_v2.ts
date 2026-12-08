import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import VoucherMasterV2 from 'App/Models/VoucherMasterV2';

export default class CreateVoucherMasterV2 extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(VoucherMasterV2.table, (table) => {
      table.string(VoucherMasterV2.columnName('id')).primary();
      table.string(VoucherMasterV2.columnName('header'), 100).notNullable().index();
      table.string(VoucherMasterV2.columnName('subHeader'), 100).index();
      table.string(VoucherMasterV2.columnName('brandName'), 100).notNullable().index();
      table.integer(VoucherMasterV2.columnName('denomination')).notNullable().index();
      table.boolean(VoucherMasterV2.columnName('isActive')).notNullable().defaultTo(true).index();
      table.string(VoucherMasterV2.columnName('partner'), 100).notNullable().index();
      table.string(VoucherMasterV2.columnName('productCode'), 100).notNullable().index();
      table.string(VoucherMasterV2.columnName('uatProductCode'), 100).nullable().index();
      table.string(VoucherMasterV2.columnName('title'), 100).notNullable();
      table.text(VoucherMasterV2.columnName('productDescription')).notNullable();

      table.float(VoucherMasterV2.columnName('savingNonCarded')).notNullable();
      table.string(VoucherMasterV2.columnName('pricingNonCarded'), 50).nullable();
      table.float(VoucherMasterV2.columnName('amountNonCarded')).notNullable();
      table.float(VoucherMasterV2.columnName('coinsNonCarded')).nullable();
      table.boolean(VoucherMasterV2.columnName('isActiveNonCarded')).notNullable().defaultTo(false).index();

      table.float(VoucherMasterV2.columnName('saving2K')).notNullable();
      table.string(VoucherMasterV2.columnName('pricing2K'), 50).nullable();
      table.float(VoucherMasterV2.columnName('amount2K')).notNullable();
      table.float(VoucherMasterV2.columnName('coins2K')).notNullable();
      table.boolean(VoucherMasterV2.columnName('isActive2K')).notNullable().defaultTo(false).index();

      table.float(VoucherMasterV2.columnName('saving5K')).notNullable();
      table.string(VoucherMasterV2.columnName('pricing5K'), 50).nullable();
      table.float(VoucherMasterV2.columnName('amount5K')).notNullable();
      table.float(VoucherMasterV2.columnName('coins5K')).notNullable();
      table.boolean(VoucherMasterV2.columnName('isActive5K')).notNullable().defaultTo(false).index();

      table.float(VoucherMasterV2.columnName('saving10K')).notNullable();
      table.string(VoucherMasterV2.columnName('pricing10K'), 50).nullable();
      table.float(VoucherMasterV2.columnName('amount10K')).notNullable();
      table.float(VoucherMasterV2.columnName('coins10K')).notNullable();
      table.boolean(VoucherMasterV2.columnName('isActive10K')).notNullable().defaultTo(false).index();

      table.string(VoucherMasterV2.columnName('logo'), 100).notNullable();
      table.jsonb(VoucherMasterV2.columnName('termsAndConditions')).notNullable();
      table.jsonb(VoucherMasterV2.columnName('steps')).notNullable();
      table.string(VoucherMasterV2.columnName('groupId'), 100).notNullable().index();
      table.string(VoucherMasterV2.columnName('redemptionLink'), 500).notNullable();
      table.integer(VoucherMasterV2.columnName('taxAndCharges')).nullable();
      table.string(VoucherMasterV2.columnName('voucherBanner'), 100).notNullable();
      table.string(VoucherMasterV2.columnName('voucherCardBanner'), 100).nullable();
      table.string(VoucherMasterV2.columnName('category'), 100).notNullable().index();
      table.integer(VoucherMasterV2.columnName('order')).notNullable().index();
      table.float(VoucherMasterV2.columnName('costToCredilio')).notNullable().index();
      table.integer(VoucherMasterV2.columnName('monthlyDenominationRedemptionLimit')).notNullable().defaultTo(0);

      table.dateTime(VoucherMasterV2.columnName('createdAt')).index();
      table.dateTime(VoucherMasterV2.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(VoucherMasterV2.table);
  }
}
