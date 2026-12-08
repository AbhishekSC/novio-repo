import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import MixPanelRequestResponseLog from 'App/Models/MixPanelRequestResponseLog';

export default class CreateMixPanelRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(MixPanelRequestResponseLog.table, (table) => {
      table.bigInteger(MixPanelRequestResponseLog.columnName('id')).primary();
      table.bigInteger(MixPanelRequestResponseLog.columnName('customerId')).index();
      table.string(MixPanelRequestResponseLog.columnName('step')).index();
      table.string(MixPanelRequestResponseLog.columnName('type')).index();
      table.jsonb(MixPanelRequestResponseLog.columnName('request'));
      table.text(MixPanelRequestResponseLog.columnName('requestRaw'));
      table.jsonb(MixPanelRequestResponseLog.columnName('response'));
      table.text(MixPanelRequestResponseLog.columnName('responseRaw'));
      table.jsonb(MixPanelRequestResponseLog.columnName('errorDetails'));
      table.dateTime(MixPanelRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(MixPanelRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(MixPanelRequestResponseLog.table);
  }
}
