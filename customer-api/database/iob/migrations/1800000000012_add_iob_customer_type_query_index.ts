import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

export default class AddIobCustomerTypeQueryIndex extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(`
      CREATE INDEX idx_iob_customer_details_status_sub_status_customer_type
      ON ${IobCustomerDetail.table} (status, sub_status, ((meta->>'customerType')));
    `);
  }

  public async down(): Promise<void> {
    await this.raw(`
      DROP INDEX IF EXISTS idx_iob_customer_details_status_sub_status_customer_type;
    `);
  }
}
