import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import Otp from 'App/Models/Otp';

export default class CreateOtp extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Otp.table, (table) => {
      table.bigInteger(Otp.columnName('id')).primary();
      table.bigInteger(Otp.columnName('mobile')).notNullable();
      table.string(Otp.columnName('type'), 30).notNullable().index();
      table.integer(Otp.columnName('otp'));
      table.bigInteger(Otp.columnName('expiry'));
      table.integer(Otp.columnName('count')).notNullable().defaultTo(0);

      table.dateTime(Otp.columnName('createdAt')).index();
      table.dateTime(Otp.columnName('updatedAt')).index();

      table.unique([Otp.columnName('mobile'), Otp.columnName('type')]);
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Otp.table);
  }
}
