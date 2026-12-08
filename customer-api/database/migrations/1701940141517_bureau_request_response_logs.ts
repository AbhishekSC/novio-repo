import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauRequestResponseLog from 'App/Models/BureauRequestResponseLog';

export default class AlterBureauRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(
      `CREATE INDEX ${BureauRequestResponseLog.table}_request_mobile_idx ON ${BureauRequestResponseLog.table} (cast (request->>'mobile' as bigint))`,
    );
  }

  public async down(): Promise<void> {
    await this.raw(`DROP INDEX ${BureauRequestResponseLog.table}_request_mobile_idx`);
  }
}
