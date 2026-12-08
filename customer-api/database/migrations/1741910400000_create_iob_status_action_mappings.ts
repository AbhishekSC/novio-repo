import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobStatusActionMapping from 'App/Models/IobStatusActionMapping';

export default class CreateIobStatusActionMappings extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobStatusActionMapping.table, (table) => {
      table.bigInteger(IobStatusActionMapping.columnName('id')).primary();
      table.string(IobStatusActionMapping.columnName('status'), 100).index();
      table.string(IobStatusActionMapping.columnName('subStatus'), 100).index();
      table.integer(IobStatusActionMapping.columnName('step'));
      table.jsonb(IobStatusActionMapping.columnName('header'));
      table.jsonb(IobStatusActionMapping.columnName('subHeader'));
      table.jsonb(IobStatusActionMapping.columnName('bullets'));
      table.string(IobStatusActionMapping.columnName('primaryActionText'), 30);
      table.text(IobStatusActionMapping.columnName('infoText'));
      table.dateTime(IobStatusActionMapping.columnName('createdAt')).index();
      table.dateTime(IobStatusActionMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobStatusActionMapping.table);
  }
}
