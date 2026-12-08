import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(`
    UPDATE tbl_bureau_reports SET created_from = 'NOVIO' where created_from = 'CUSTOMER';
    `);
  }
}
