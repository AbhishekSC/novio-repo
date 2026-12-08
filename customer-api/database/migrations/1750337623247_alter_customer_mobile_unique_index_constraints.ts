import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Mobile from 'App/Models/Mobile';

export default class AlterCustomerMobileUniqueIndexConstraint extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Mobile.table, (table) => {
      table.bigInteger(Mobile.columnName('mobile')).notNullable().unique().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Mobile.table, (table) => {
      table.bigInteger(Mobile.columnName('mobile')).notNullable().index().alter();
    });
  }
}
