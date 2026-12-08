import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class AlterCustomerAddNovioScorePlanFirstInteractionAtColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dateTime(Customer.columnName('firstNovioScoreInteractionAt')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dropColumn(Customer.columnName('firstNovioScoreInteractionAt'));
    });
  }
}
