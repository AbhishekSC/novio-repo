import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmSingularAttributionHistory from 'App/Models/SbmSingularAttributionHistory';

export default class CreateSbmSingularAttributionHistory extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmSingularAttributionHistory.table, (table) => {
      table.bigInteger(SbmSingularAttributionHistory.columnName('id')).primary();
      table.bigInteger(SbmSingularAttributionHistory.columnName('customerId')).index();
      table.string(SbmSingularAttributionHistory.columnName('utmSource'));
      table.string(SbmSingularAttributionHistory.columnName('utmCampaign'));
      table.string(SbmSingularAttributionHistory.columnName('referrer'));
      table.dateTime(SbmSingularAttributionHistory.columnName('assignmentDate'));
      table.dateTime(SbmSingularAttributionHistory.columnName('createdAt')).index();
      table.dateTime(SbmSingularAttributionHistory.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmSingularAttributionHistory.table);
  }
}
