import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DiscoverySession from 'App/Models/DiscoverySession';

export default class CreateDiscoverySessions extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DiscoverySession.table, (table) => {
      table.bigInteger(DiscoverySession.columnName('id')).primary();
      table.string(DiscoverySession.columnName('token')).notNullable().unique().index();
      table.string(DiscoverySession.columnName('deviceHash')).notNullable().index();
      table.string(DiscoverySession.columnName('deviceId')).nullable().index();
      table.boolean(DiscoverySession.columnName('isRegistered')).notNullable().defaultTo(false).index();
      table.bigInteger(DiscoverySession.columnName('customerId')).nullable().index();
      table.jsonb(DiscoverySession.columnName('meta')).nullable();
      table.dateTime(DiscoverySession.columnName('expiresAt')).notNullable().index();
      table.dateTime(DiscoverySession.columnName('createdAt')).index();
      table.dateTime(DiscoverySession.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DiscoverySession.table);
  }
}
