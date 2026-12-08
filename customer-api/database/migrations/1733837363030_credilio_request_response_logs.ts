import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';

export default class AlterCredilioRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CredilioRequestResponseLog.table, (table) => {
      table.string(CredilioRequestResponseLog.columnName('step'), 255).nullable().alter();
      table.string(CredilioRequestResponseLog.columnName('status'), 255).nullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CredilioRequestResponseLog.table, (table) => {
      table.string(CredilioRequestResponseLog.columnName('status'), 30).notNullable().alter();
      table.string(CredilioRequestResponseLog.columnName('step'), 30).notNullable().alter();
    });
  }
}
