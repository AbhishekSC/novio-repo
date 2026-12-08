import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';
import MtuzoRequestResponseLog from 'App/Models/MtuzoRequestResponseLog';
import ThriweRequestResponseLog from 'App/Models/ThriweRequestResponseLog';

export default class AlterMtuzoThriweAddResponseTime extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(`ALTER TABLE ${ThriweRequestResponseLog.table} ADD COLUMN response_time BIGINT`);
    await this.raw(`ALTER TABLE ${CredilioRequestResponseLog.table} ADD COLUMN response_time BIGINT`);
    await this.raw(`ALTER TABLE ${MtuzoRequestResponseLog.table} ALTER COLUMN response_time TYPE BIGINT`);
  }

  public async down(): Promise<void> {
    await this.raw(`ALTER TABLE ${ThriweRequestResponseLog.table} DROP COLUMN response_time`);
    await this.raw(`ALTER TABLE ${CredilioRequestResponseLog.table} DROP COLUMN response_time`);
    await this.raw(`ALTER TABLE ${MtuzoRequestResponseLog.table} ALTER COLUMN response_time TYPE DECIMAL(8, 2)`);
  }
}
