import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';

export default class CreateCustomerNovioScorePlans extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerNovioScorePlan.table, (table) => {
      table.bigInteger(CustomerNovioScorePlan.columnName('id')).primary();
      table.bigInteger(CustomerNovioScorePlan.columnName('customerId')).notNullable().index();
      table.string(CustomerNovioScorePlan.columnName('planType'), 50).notNullable().index();
      table.dateTime(CustomerNovioScorePlan.columnName('startDate')).nullable().index();
      table.dateTime(CustomerNovioScorePlan.columnName('endDate')).nullable().index();
      table.text(CustomerNovioScorePlan.columnName('remark')).nullable();
      table.string(CustomerNovioScorePlan.columnName('status'), 50).notNullable().index();
      table.bigInteger('air_pay_transaction_id').nullable().index();
      table.jsonb(CustomerNovioScorePlan.columnName('meta')).nullable();
      table.integer(CustomerNovioScorePlan.columnName('amount')).notNullable().defaultTo(0);
      table.dateTime(CustomerNovioScorePlan.columnName('createdAt')).index();
      table.dateTime(CustomerNovioScorePlan.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerNovioScorePlan.table);
  }
}
