import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerNovioScoreHistory from 'App/Models/CustomerNovioScoreHistory';

export default class CreateCustomerNovioScoreHistory extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerNovioScoreHistory.table, (table) => {
      table.bigInteger(CustomerNovioScoreHistory.columnName('id')).primary();
      table.bigInteger(CustomerNovioScoreHistory.columnName('customerId')).notNullable().index();
      table.jsonb(CustomerNovioScoreHistory.columnName('scoreHistory')).notNullable();
      table.boolean(CustomerNovioScoreHistory.columnName('isAchieved')).defaultTo(false);
      table.boolean(CustomerNovioScoreHistory.columnName('isActive')).defaultTo(true);
      table.jsonb(CustomerNovioScoreHistory.columnName('target')).notNullable();

      table.dateTime(CustomerNovioScoreHistory.columnName('createdAt')).index();
      table.dateTime(CustomerNovioScoreHistory.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerNovioScoreHistory.table);
  }
}
