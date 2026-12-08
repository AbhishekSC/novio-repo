import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';

export default class CreateEventStatusSubStatusMappings extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(EventStatusSubStatusMapping.table, (table) => {
      table.bigInteger(EventStatusSubStatusMapping.columnName('id')).primary();
      table.string(EventStatusSubStatusMapping.columnName('eventName'), 100).notNullable().index();
      table.string(EventStatusSubStatusMapping.columnName('eventCode'), 100).index();
      table.string(EventStatusSubStatusMapping.columnName('eventStatus'), 50).index();
      table.string(EventStatusSubStatusMapping.columnName('eventType'), 50).index();
      table.string(EventStatusSubStatusMapping.columnName('eventMessage')).index();
      table.string(EventStatusSubStatusMapping.columnName('status'), 100).index();
      table.string(EventStatusSubStatusMapping.columnName('subStatus'), 150).index();
      table.string(EventStatusSubStatusMapping.columnName('displaySubStatus'));
      table.string(EventStatusSubStatusMapping.columnName('lenderId'), 100).index();
      table.string(EventStatusSubStatusMapping.columnName('appsFlyerEventName'));
      table.string(EventStatusSubStatusMapping.columnName('cleverTapEventName'));
      table.string(EventStatusSubStatusMapping.columnName('mixPanelEventName'));
      table.dateTime(EventStatusSubStatusMapping.columnName('createdAt')).index();
      table.dateTime(EventStatusSubStatusMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(EventStatusSubStatusMapping.table);
  }
}
