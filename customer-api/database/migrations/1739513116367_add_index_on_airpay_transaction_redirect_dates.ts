import BaseSchema from '@ioc:Adonis/Lucid/Schema';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.raw(
      `create index tbl_airpay_transactions_redirected_date_index ON tbl_airpay_transactions ((meta->'redirectedDate'))`,
    );
  }

  public async down(): Promise<void> {
    this.schema.raw(`DROP INDEX IF EXISTS tbl_airpay_transactions_redirected_date_index`);
  }
}
