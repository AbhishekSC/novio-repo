import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import MixPanelQueueLog from 'App/Models/MixPanelQueueLog';

export default class CreateMixPanelQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(MixPanelQueueLog.table, (table) => {
      table.bigInteger(MixPanelQueueLog.columnName('id')).primary();
      table.string(MixPanelQueueLog.columnName('step')).index();
      table.jsonb(MixPanelQueueLog.columnName('params'));
      table.boolean(MixPanelQueueLog.columnName('sent')).defaultTo(false);
      table.timestamp(MixPanelQueueLog.columnName('sentAt'));
      table.text(MixPanelQueueLog.columnName('responseRaw'));
      table.jsonb(MixPanelQueueLog.columnName('response'));
      table.boolean(MixPanelQueueLog.columnName('error')).defaultTo(false);
      table.timestamp(MixPanelQueueLog.columnName('errorAt'));
      table.text(MixPanelQueueLog.columnName('errorDetails'));
      table.integer(MixPanelQueueLog.columnName('retryCount'));
      table.timestamp(MixPanelQueueLog.columnName('createdAt')).index();
      table.timestamp(MixPanelQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(MixPanelQueueLog.table);
  }
}
