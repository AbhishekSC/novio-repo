import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobFixedDepositMaster from 'App/Models/IobFixedDepositMaster';

export default class AlterIobFixedDepositMasterAddFdRanges extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobFixedDepositMaster.table, (table) => {
      table.string(IobFixedDepositMaster.columnName('fdRange'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobFixedDepositMaster.table, (table) => {
      table.dropColumn(IobFixedDepositMaster.columnName('fdRange'));
    });
  }
}
