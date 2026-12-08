import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class AlterCustomerAddCreditCardJourneyTypeColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.string(Customer.columnName('creditCardJourneyType'), 50).nullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dropColumn(Customer.columnName('creditCardJourneyType'));
    });
  }
}
