import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import Lender from 'App/Models/Lender';

export default class CreateLender extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Lender.table, (table) => {
      table.string(Lender.columnName('id'), 50).primary();
      table.string(Lender.columnName('name'), 100).notNullable();
      table.string(Lender.columnName('shortName'), 50).notNullable();
      table.boolean(Lender.columnName('isActive')).notNullable();
      table.string(Lender.columnName('icon'), 200);
      table.string(Lender.columnName('logo'), 200).notNullable();
      table.string(Lender.columnName('backgroundImage'), 200);
      table.dateTime(Lender.columnName('createdAt')).index();
      table.dateTime(Lender.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Lender.table);
  }
}
