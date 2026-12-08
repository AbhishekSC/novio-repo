import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbEventActionMapping from 'App/Models/DcbEventActionMapping';

export default class CreateDcbEventActionMappings extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DcbEventActionMapping.table, (table) => {
      table.bigInteger(DcbEventActionMapping.columnName('id')).primary();
      table.string(DcbEventActionMapping.columnName('eventName'), 100).index();
      table.string(DcbEventActionMapping.columnName('eventCode'), 100).index();
      table.string(DcbEventActionMapping.columnName('eventType'), 50);
      table.string(DcbEventActionMapping.columnName('eventStatus'), 50);
      table.string(DcbEventActionMapping.columnName('eventMessage'), 150);
      table.string(DcbEventActionMapping.columnName('errorReason'), 100);
      table.integer(DcbEventActionMapping.columnName('step'));
      table.jsonb(DcbEventActionMapping.columnName('header'));
      table.jsonb(DcbEventActionMapping.columnName('subHeader'));
      table.jsonb(DcbEventActionMapping.columnName('bullets'));
      table.string(DcbEventActionMapping.columnName('timer'), 20);
      table.jsonb('primary_action');
      table.jsonb(DcbEventActionMapping.columnName('secondaryAction'));
      table.text(DcbEventActionMapping.columnName('infoText'));
      table.dateTime(DcbEventActionMapping.columnName('createdAt')).index();
      table.dateTime(DcbEventActionMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DcbEventActionMapping.table);
  }
}
