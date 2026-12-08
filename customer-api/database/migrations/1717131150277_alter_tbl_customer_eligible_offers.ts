import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerEligibleOffer from 'App/Models/CustomerEligibleOffer';

export default class AlterCustomerEligibleOffer extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerEligibleOffer.table, (table) => {
      table.string(CustomerEligibleOffer.columnName('offerStatus')).nullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerEligibleOffer.table, (table) => {
      table.string(CustomerEligibleOffer.columnName('offerStatus')).notNullable().alter();
    });
  }
}
