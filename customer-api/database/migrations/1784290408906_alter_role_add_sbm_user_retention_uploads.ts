import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Role from 'App/Models/Role';

export default class AlterRoleAddSbmUserRetentionUpload extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Role.table, (table) => {
      table.jsonb(Role.columnName('sbmUserRetentionUpload'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Role.table, (table) => {
      table.dropColumn(Role.columnName('sbmUserRetentionUpload'));
    });
  }
}
