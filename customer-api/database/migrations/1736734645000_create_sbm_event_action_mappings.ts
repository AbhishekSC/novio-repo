import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmEventActionMapping from 'App/Models/SbmEventActionMapping';

export default class CreateSbmEventActionMappings extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmEventActionMapping.table, (table) => {
      table.bigInteger(SbmEventActionMapping.columnName('id')).primary();
      table.string(SbmEventActionMapping.columnName('eventName'), 100).index();
      table.string(SbmEventActionMapping.columnName('eventCode'), 100).index();
      table.string(SbmEventActionMapping.columnName('eventType'), 50);
      table.string(SbmEventActionMapping.columnName('eventStatus'), 50);
      table.string(SbmEventActionMapping.columnName('eventMessage'), 150);
      table.string(SbmEventActionMapping.columnName('errorReason'), 100);
      table.integer(SbmEventActionMapping.columnName('step'));
      table.jsonb(SbmEventActionMapping.columnName('header'));
      table.jsonb(SbmEventActionMapping.columnName('subHeader'));
      table.jsonb(SbmEventActionMapping.columnName('bullets'));
      table.string(SbmEventActionMapping.columnName('timer'), 20);
      table.jsonb('primary_action');
      table.jsonb(SbmEventActionMapping.columnName('secondaryAction'));
      table.text(SbmEventActionMapping.columnName('infoText'));
      table.dateTime(SbmEventActionMapping.columnName('createdAt')).index();
      table.dateTime(SbmEventActionMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmEventActionMapping.table);
  }
}
