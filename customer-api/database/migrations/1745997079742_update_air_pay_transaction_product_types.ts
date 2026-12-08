import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Database from '@ioc:Adonis/Lucid/Database';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';

export default class UpdateAirPayTransactionProductType extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(
      `
      UPDATE ${PaymentTransaction.table}
      SET ${PaymentTransaction.columnName('productType')} = ?
      `,
      [AirpayTransactionProductTypeEnum.VALUE_PACK],
    );
  }
}
