import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobFixedDepositMaster from 'App/Models/IobFixedDepositMaster';

export default class AlterIobFixedDepositMasterAddTags extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobFixedDepositMaster.table, (table) => {
      table.json(IobFixedDepositMaster.columnName('tag')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobFixedDepositMaster.table, (table) => {
      table.dropColumn(IobFixedDepositMaster.columnName('tag'));
    });
  }
}
