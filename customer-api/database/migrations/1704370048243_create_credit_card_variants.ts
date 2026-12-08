import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import CreditCardVariant from 'App/Models/CreditCardVariant';

export default class CreateCreditCardVariant extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CreditCardVariant.table, (table) => {
      table.string(CreditCardVariant.columnName('id'), 50).primary();
      table.string(CreditCardVariant.columnName('lenderId'), 50).notNullable();
      table.string(CreditCardVariant.columnName('name'), 100).notNullable();
      table.string(CreditCardVariant.columnName('image'), 200);
      table.string(CreditCardVariant.columnName('savings'), 100);
      table.boolean(CreditCardVariant.columnName('isActive')).notNullable();
      table.jsonb(CreditCardVariant.columnName('cardCodes'));

      table.dateTime(CreditCardVariant.columnName('createdAt')).index();
      table.dateTime(CreditCardVariant.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CreditCardVariant.table);
  }
}
