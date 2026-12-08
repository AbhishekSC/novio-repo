import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CreditCardNetwork from 'App/Models/CreditCardNetwork';

export default class CreateCreditCardNetwork extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CreditCardNetwork.table, (table) => {
      table.string(CreditCardNetwork.columnName('id'), 50).primary();
      table.string(CreditCardNetwork.columnName('name'), 100).notNullable();
      table.string(CreditCardNetwork.columnName('image'), 200);
      table.integer(CreditCardNetwork.columnName('order')).notNullable();
      table.boolean(CreditCardNetwork.columnName('isActive')).notNullable();
      table.dateTime(CreditCardNetwork.columnName('createdAt')).index();
      table.dateTime(CreditCardNetwork.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CreditCardNetwork.table);
  }
}
