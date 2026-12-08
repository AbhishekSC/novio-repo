import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpendVoucher from 'App/Models/CustomerSpendVoucher';
import { CustomerSpendVoucherStatusEnum } from 'Contracts/enums/SpendVoucher';

export default class AlterCustomerSpendVoucherPeriodUnique extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.raw(`
      ALTER TABLE ${CustomerSpendVoucher.table}
      DROP CONSTRAINT IF EXISTS ${CustomerSpendVoucher.table}_customer_id_voucher_type_start_date
    `);

    this.schema.raw(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_${CustomerSpendVoucher.table}_customer_type_period_active_unique
      ON ${CustomerSpendVoucher.table} (
        ${CustomerSpendVoucher.columnName('customerId')},
        ${CustomerSpendVoucher.columnName('voucherType')},
        ${CustomerSpendVoucher.columnName('startDate')}
      )
      WHERE ${CustomerSpendVoucher.columnName('status')} != '${CustomerSpendVoucherStatusEnum.CANCELLED}'
    `);
  }

  public async down(): Promise<void> {
    this.schema.raw(`
      DROP INDEX IF EXISTS idx_${CustomerSpendVoucher.table}_customer_type_period_active_unique
    `);
  }
}
