import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobFixedDepositMaster from 'App/Models/IobFixedDepositMaster';

export default class AlterIobFixedDepositMasterAddScreen extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobFixedDepositMaster.table, (table) => {
      table.string(IobFixedDepositMaster.columnName('screen'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobFixedDepositMaster.table, (table) => {
      table.dropColumn(IobFixedDepositMaster.columnName('screen'));
    });
  }
}
