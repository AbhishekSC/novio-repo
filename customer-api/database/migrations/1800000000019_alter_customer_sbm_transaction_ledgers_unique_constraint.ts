import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';

export default class AlterCustomerSbmTransactionLedgersUniqueConstraint extends BaseSchema {
  // CREATE/DROP INDEX CONCURRENTLY cannot run inside a transaction block in Postgres.
  public static disableTransactions = true;

  public async up(): Promise<void> {
    this.schema.raw(`
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_${
        CustomerSbmTransactionLedger.table
      }_timeline_type_subtype_unique
      ON ${CustomerSbmTransactionLedger.table} (
        ${CustomerSbmTransactionLedger.columnName('customerSpenseTimelineId')},
        ${CustomerSbmTransactionLedger.columnName('type')},
        ${CustomerSbmTransactionLedger.columnName('subType')}
      )
    `);
  }

  public async down(): Promise<void> {
    this.schema.raw(`
      DROP INDEX CONCURRENTLY IF EXISTS idx_${CustomerSbmTransactionLedger.table}_timeline_type_subtype_unique
    `);
  }
}
