import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpendVoucher from 'App/Models/CustomerSpendVoucher';
import SpendVoucherCode from 'App/Models/SpendVoucherCode';

export default class AlterSpendVoucherClaimUniques extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.raw(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_${CustomerSpendVoucher.table}_customer_master_period_claimed_unique
      ON ${CustomerSpendVoucher.table} (
        ${CustomerSpendVoucher.columnName('customerId')},
        ${CustomerSpendVoucher.columnName('spendVoucherMasterId')},
        ${CustomerSpendVoucher.columnName('startDate')}
      )
      WHERE ${CustomerSpendVoucher.columnName('claimedAt')} IS NOT NULL
      AND ${CustomerSpendVoucher.columnName('spendVoucherMasterId')} IS NOT NULL
    `);

    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_${SpendVoucherCode.table}_assigned_customer_master_lookup
      ON ${SpendVoucherCode.table} (
        ${SpendVoucherCode.columnName('assignedCustomerId')},
        ${SpendVoucherCode.columnName('spendVoucherMasterId')},
        ${SpendVoucherCode.columnName('assignedAt')}
      )
      WHERE ${SpendVoucherCode.columnName('assignedCustomerId')} IS NOT NULL
    `);

    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_${SpendVoucherCode.table}_master_status_expiry
      ON ${SpendVoucherCode.table} (
        ${SpendVoucherCode.columnName('spendVoucherMasterId')},
        ${SpendVoucherCode.columnName('status')},
        ${SpendVoucherCode.columnName('vendorExpiryDate')}
      )
    `);
  }

  public async down(): Promise<void> {
    this.schema.raw(`
      DROP INDEX IF EXISTS idx_${CustomerSpendVoucher.table}_customer_master_period_claimed_unique
    `);

    this.schema.raw(`
      DROP INDEX IF EXISTS idx_${SpendVoucherCode.table}_assigned_customer_master_lookup
    `);

    this.schema.raw(`
      DROP INDEX IF EXISTS idx_${SpendVoucherCode.table}_master_status_expiry
    `);
  }
}
