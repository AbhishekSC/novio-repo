import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import FixedDepositMaster from 'App/Models/FixedDepositMaster';

export default class CreateFixedDepositMasterTable extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(FixedDepositMaster.table, (table) => {
      table.bigInteger(FixedDepositMaster.columnName('id')).primary();
      table.string(FixedDepositMaster.columnName('lenderId')).notNullable().index();
      table.string(FixedDepositMaster.columnName('issuerId')).notNullable().index();
      table.string(FixedDepositMaster.columnName('issuer')).notNullable();
      table.boolean(FixedDepositMaster.columnName('isActive'));
      table.integer(FixedDepositMaster.columnName('order')).notNullable();
      table.string(FixedDepositMaster.columnName('keyHighlight')).notNullable();
      table.integer(FixedDepositMaster.columnName('tenure')).notNullable();
      table.bigInteger(FixedDepositMaster.columnName('amount')).notNullable();
      table.string(FixedDepositMaster.columnName('payout')).notNullable();
      table.string(FixedDepositMaster.columnName('redirect')).notNullable();
      table.float(FixedDepositMaster.columnName('interestRate')).notNullable();
      table.string(FixedDepositMaster.columnName('gradient')).notNullable();
      table.string(FixedDepositMaster.columnName('icon')).notNullable();
      table.jsonb(FixedDepositMaster.columnName('meta'));

      table.dateTime(FixedDepositMaster.columnName('createdAt')).index();
      table.dateTime(FixedDepositMaster.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(FixedDepositMaster.table);
  }
}
