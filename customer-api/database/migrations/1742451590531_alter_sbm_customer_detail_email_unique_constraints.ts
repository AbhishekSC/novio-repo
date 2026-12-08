import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

export default class AlterSbmCustomerDetailEmailUniqueConstraint extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dropUnique([SbmCustomerDetail.columnName('email')]);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.unique([SbmCustomerDetail.columnName('email')]);
    });
  }
}
