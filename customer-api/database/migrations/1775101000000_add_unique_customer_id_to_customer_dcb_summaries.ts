import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';

export default class AddUniqueCustomerIdToCustomerDcbSummaries extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(
      `ALTER TABLE "${CustomerDcbSummary.table}" ADD CONSTRAINT "${CustomerDcbSummary.table}_customer_id_unique" UNIQUE (customer_id)`,
    );
  }

  public async down(): Promise<void> {
    await this.raw(
      `ALTER TABLE "${CustomerDcbSummary.table}" DROP CONSTRAINT IF EXISTS "${CustomerDcbSummary.table}_customer_id_unique"`,
    );
  }
}
