import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Role from 'App/Models/Role';

export default class AlterRolesAddPromotionalCoin extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Role.table, (table) => {
      table.jsonb(Role.columnName('promotionalCoin'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Role.table, (table) => {
      table.dropColumn(Role.columnName('promotionalCoin'));
    });
  }
}
