import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import { IobApiStepEnum } from 'Contracts/enums/Iob';

export default class AlterIobRequestResponseAddIndex extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(`
      CREATE INDEX idx_iob_req_penny_drop_cust_acc_no
      ON ${IobRequestResponseLog.table} (
        (request->'payInstrument'->'payDetails'->>'custAccNo')
      )
      WHERE step = '${IobApiStepEnum.PENNY_DROP}';
    `);

    await this.raw(`
      CREATE INDEX idx_iob_res_penny_drop_status_code
      ON ${IobRequestResponseLog.table} (
        (response->'payInstrument'->'responseDetails'->>'statusCode')
      )
      WHERE step = '${IobApiStepEnum.PENNY_DROP}';
    `);
  }

  public async down(): Promise<void> {
    await this.raw(`
      DROP INDEX IF EXISTS idx_iob_req_penny_drop_cust_acc_no;
    `);

    await this.raw(`
      DROP INDEX IF EXISTS idx_iob_res_penny_drop_status_code;
    `);
  }
}
