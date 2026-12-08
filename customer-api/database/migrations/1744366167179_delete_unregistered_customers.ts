import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Mobile from 'App/Models/Mobile';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';

export default class DeleteUnregisteredCustomers extends BaseSchema {
  public async up(): Promise<void> {
    await this.schema.raw(
      `DELETE FROM ${UnregisteredCustomer.table}
      WHERE mobile IN (
          SELECT urc.mobile
          FROM ${UnregisteredCustomer.table} urc INNER JOIN ${Mobile.table} mob ON urc.mobile = mob.mobile
      )`,
    );
  }
}
