import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import MixPanelRequestResponseLog from 'App/Models/MixPanelRequestResponseLog';

export default class CreateAlterMixPanelRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(MixPanelRequestResponseLog.table, (table) => {
      table.bigInteger(MixPanelRequestResponseLog.columnName('responseTime'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(MixPanelRequestResponseLog.table, (table) => {
      table.dropColumn(MixPanelRequestResponseLog.columnName('responseTime'));
    });
  }
}
