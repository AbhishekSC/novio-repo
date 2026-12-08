import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import Customer from 'App/Models/Customer';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

export default class AlterCustomerAndSbmCustomerDetailsAddSbmVersions extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.string(Customer.columnName('sbmVersion'), 20).defaultTo(SbmVersionEnum.SMT).nullable();
    });

    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.string(SbmCustomerDetail.columnName('sbmVersion'), 20).defaultTo(SbmVersionEnum.SMT).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dropColumn(Customer.columnName('sbmVersion'));
    });

    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dropColumn(SbmCustomerDetail.columnName('sbmVersion'));
    });
  }
}
