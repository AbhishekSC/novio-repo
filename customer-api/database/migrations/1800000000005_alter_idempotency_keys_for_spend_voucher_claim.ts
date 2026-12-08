import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IdempotencyKey from 'App/Models/IdempotencyKey';

export default class AlterIdempotencyKeysForSpendVoucherClaim extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IdempotencyKey.table, (table) => {
      table.string(IdempotencyKey.columnName('processingStatus'), 50).nullable().index();
    });

    this.schema.raw(`
      UPDATE ${IdempotencyKey.table}
      SET ${IdempotencyKey.columnName('processingStatus')} = 'SUCCEEDED'
      WHERE ${IdempotencyKey.columnName('processingStatus')} IS NULL
    `);

    this.schema.raw(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_${IdempotencyKey.table}_customer_reqtype_idempotency
      ON ${IdempotencyKey.table} (
        ${IdempotencyKey.columnName('customerId')},
        ${IdempotencyKey.columnName('requestType')},
        ${IdempotencyKey.columnName('idempotencyKey')}
      )
    `);
  }

  public async down(): Promise<void> {
    this.schema.raw(`
      DROP INDEX IF EXISTS idx_${IdempotencyKey.table}_customer_reqtype_idempotency
    `);

    this.schema.alterTable(IdempotencyKey.table, (table) => {
      table.dropColumn(IdempotencyKey.columnName('processingStatus'));
    });
  }
}
