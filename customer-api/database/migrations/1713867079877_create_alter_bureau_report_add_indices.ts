import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReport from 'App/Models/BureauReport';

export default class CreateAlterBureauReportAddIndex extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(`CREATE INDEX "${BureauReport.table}_type_index" ON "${BureauReport.table}" ("type")`);
    await this.raw(
      `CREATE INDEX "${BureauReport.table}_created_from_index" ON "${BureauReport.table}" ("created_from")`,
    );
  }

  public async down(): Promise<void> {
    await this.raw(`DROP INDEX "${BureauReport.table}_type_index"`);
    await this.raw(`DROP INDEX "${BureauReport.table}_created_from_index"`);
  }
}
