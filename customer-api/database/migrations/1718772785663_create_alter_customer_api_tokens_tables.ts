import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import CustomerApiToken from 'App/Models/CustomerApiToken';

export default class AlterCustomerApiTokensTable extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerApiToken.table, (table) => {
      table.dateTime(CustomerApiToken.columnName('updatedAt')).index();
    });
  }
}
