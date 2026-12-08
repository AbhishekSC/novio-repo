import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpendVoucherMaster from 'App/Models/SpendVoucherMaster';

export default class extends BaseSchema {
  protected tableName = SpendVoucherMaster.table;

  public async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.string(SpendVoucherMaster.columnName('id')).primary();
      table.string(SpendVoucherMaster.columnName('voucherTitle'), 100).notNullable();
      table.string(SpendVoucherMaster.columnName('voucherType'), 100).notNullable().index();
      table.string(SpendVoucherMaster.columnName('voucherBenefit'), 100).nullable().index();
      table.jsonb(SpendVoucherMaster.columnName('allowedBenefitCodes')).notNullable();
      table.text(SpendVoucherMaster.columnName('description')).nullable();
      table.string(SpendVoucherMaster.columnName('logo'), 100).notNullable();
      table.string(SpendVoucherMaster.columnName('redemptionType'), 100).notNullable().index();
      table.integer(SpendVoucherMaster.columnName('maxRedemptionLimit')).notNullable();
      table.integer(SpendVoucherMaster.columnName('voucherValidityDays')).notNullable();
      table.integer(SpendVoucherMaster.columnName('inventoryAlertThreshold')).notNullable();
      table.boolean(SpendVoucherMaster.columnName('isActive')).notNullable().index();
      table.jsonb(SpendVoucherMaster.columnName('termsAndConditions')).notNullable();
      table.jsonb(SpendVoucherMaster.columnName('steps')).notNullable();
      table.dateTime(SpendVoucherMaster.columnName('lastInventoryAlertAt')).nullable().index();
      table.integer(SpendVoucherMaster.columnName('minFdAmount')).notNullable().index();
      table.integer(SpendVoucherMaster.columnName('minimumMonthlySpendAmount')).notNullable();
      table.dateTime(SpendVoucherMaster.columnName('createdAt')).index();
      table.dateTime(SpendVoucherMaster.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
