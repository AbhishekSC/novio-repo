import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbEventActionMapping from 'App/Models/DcbEventActionMapping';

export default class AlterDcbEventActionMappingsDropPrimaryAction extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DcbEventActionMapping.table, (table) => {
      table.dropColumn('primary_action');
      table.string(DcbEventActionMapping.columnName('primaryActionText'), 30);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(DcbEventActionMapping.table, (table) => {
      table.dropColumn(DcbEventActionMapping.columnName('primaryActionText'));
      table.jsonb('primary_action');
    });
  }
}
