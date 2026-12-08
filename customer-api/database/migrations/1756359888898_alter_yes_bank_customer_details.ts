import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';

export default class extends BaseSchema {
  protected tableName = 'alter_yes_bank_customer_details';

  public async up(): Promise<void> {
    await Database.rawQuery(`
      ALTER TABLE ${YesBankCustomerDetail.table}
      ALTER COLUMN ${YesBankCustomerDetail.columnName('applicationReferenceNumber')} TYPE bigint
      USING ${YesBankCustomerDetail.columnName('applicationReferenceNumber')}::bigint;
    `);
  }

  public async down(): Promise<void> {
    await Database.rawQuery(`
      ALTER TABLE ${YesBankCustomerDetail.table}
      ALTER COLUMN ${YesBankCustomerDetail.columnName('applicationReferenceNumber')} TYPE varchar
      USING ${YesBankCustomerDetail.columnName('applicationReferenceNumber')}::varchar;
    `);
  }
}
