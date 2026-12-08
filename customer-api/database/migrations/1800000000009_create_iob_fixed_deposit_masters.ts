import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobFixedDepositMaster from 'App/Models/IobFixedDepositMaster';

export default class CreateIobFixedDepositMasters extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobFixedDepositMaster.table, (table) => {
      table.string(IobFixedDepositMaster.columnName('id')).primary();
      table.string(IobFixedDepositMaster.columnName('label')).notNullable();
      table.integer(IobFixedDepositMaster.columnName('amount')).notNullable();
      table.string(IobFixedDepositMaster.columnName('savingsText')).notNullable();
      table.jsonb(IobFixedDepositMaster.columnName('benefits')).notNullable();
      table.boolean(IobFixedDepositMaster.columnName('isDefaultSelected')).notNullable();
      table.integer(IobFixedDepositMaster.columnName('order')).notNullable();
      table.boolean(IobFixedDepositMaster.columnName('isActive')).notNullable();

      table.timestamp(IobFixedDepositMaster.columnName('createdAt'), { useTz: true });
      table.timestamp(IobFixedDepositMaster.columnName('updatedAt'), { useTz: true });
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobFixedDepositMaster.table);
  }
}
