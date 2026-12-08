import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import AdminApiToken from 'App/Models/AdminApiToken';

export default class UpdateAdminApiToken extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(AdminApiToken.table, (table) => {
      table.timestamp(AdminApiToken.columnName('updatedAt'), { useTz: true }).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(AdminApiToken.table);
  }
}
