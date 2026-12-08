import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';

export default class AlterEventStatusSubStatusMappingsAddFirebaseAnalyticsEventName extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(EventStatusSubStatusMapping.table, (table) => {
      table.string(EventStatusSubStatusMapping.columnName('firebaseEventName')).index().nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(EventStatusSubStatusMapping.table, (table) => {
      table.dropColumn(EventStatusSubStatusMapping.columnName('firebaseEventName'));
    });
  }
}
