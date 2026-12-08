import BaseSchema from '@ioc:Adonis/Lucid/Schema';

export default class AlterCustomersAddEmailIndex extends BaseSchema {
  public async up(): Promise<void> {
    await this.db.rawQuery('CREATE INDEX IF NOT EXISTS tbl_customers_email_index ON tbl_customers (email)');
  }

  public async down(): Promise<void> {
    await this.db.rawQuery('DROP INDEX IF EXISTS tbl_customers_email_index');
  }
}
