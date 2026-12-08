import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Role from 'App/Models/Role';

export default class AlterRolesAddColumnSpendVoucherUpload extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Role.table, (table) => {
      table.jsonb(Role.columnName('spendVoucherCode')).defaultTo(
        JSON.stringify({
          hasAccess: false,
          canViewList: false,
          operations: {
            create: false,
            read: false,
            update: false,
            delete: false,
          },
        }),
      );
      table.jsonb(Role.columnName('spendVoucherQualification')).defaultTo(
        JSON.stringify({
          hasAccess: false,
          canViewList: false,
          operations: {
            create: false,
            read: false,
            update: false,
            delete: false,
          },
        }),
      );
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Role.table, (table) => {
      table.dropColumn(Role.columnName('spendVoucherCode'));
      table.dropColumn(Role.columnName('spendVoucherQualification'));
    });
  }
}
