import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentTransaction from 'App/Models/PaymentTransaction';

export default class AlterAirpayTransaction extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(`ALTER TABLE ${PaymentTransaction.table} ALTER COLUMN id TYPE bigint USING id::bigint`);
  }

  public async down(): Promise<void> {
    await Database.rawQuery(`ALTER TABLE ${PaymentTransaction.table} ALTER COLUMN id TYPE varchar(50)`);
  }
}
