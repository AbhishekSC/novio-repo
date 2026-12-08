import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmEventActionMapping from 'App/Models/SbmEventActionMapping';

export default class AlterSbmEventActionMappingsDropPrimaryAction extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmEventActionMapping.table, (table) => {
      table.dropColumn('primary_action');
      table.string(SbmEventActionMapping.columnName('primaryActionText'), 30);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmEventActionMapping.table, (table) => {
      table.dropColumn(SbmEventActionMapping.columnName('primaryActionText'));
      table.jsonb('primary_action');
    });
  }
}
