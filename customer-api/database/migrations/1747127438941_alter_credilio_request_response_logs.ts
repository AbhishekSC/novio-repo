import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';

export default class AlterCredilioRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(`
      ALTER TABLE ${CredilioRequestResponseLog.table}
      RENAME COLUMN request TO request_raw
    `);
    await Database.rawQuery(`
      ALTER TABLE ${CredilioRequestResponseLog.table}
      RENAME COLUMN response TO response_raw
    `);

    await Database.rawQuery(`
      ALTER TABLE ${CredilioRequestResponseLog.table}
        ADD COLUMN request jsonb,
        ADD COLUMN response jsonb,
        ADD COLUMN retry_count integer DEFAULT 0
    `);
  }
}
