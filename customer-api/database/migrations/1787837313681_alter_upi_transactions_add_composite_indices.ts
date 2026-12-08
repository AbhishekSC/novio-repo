import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import UpiTransaction from 'App/Models/UpiTransaction';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(UpiTransaction.table, (table) => {
      table.index(
        [
          UpiTransaction.columnName('customerId'),
          UpiTransaction.columnName('subType'),
          UpiTransaction.columnName('result'),
        ],
        'idx_upi_transactions_customer_id_subtype_result',
      );
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(UpiTransaction.table, (table) => {
      table.dropIndex(
        [
          UpiTransaction.columnName('customerId'),
          UpiTransaction.columnName('subType'),
          UpiTransaction.columnName('result'),
        ],
        'idx_upi_transactions_customer_id_subtype_result',
      );
    });
  }
}
