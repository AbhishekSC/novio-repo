import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PersonalLoanMaster from 'App/Models/PersonalLoanMaster';

export default class CreatePersonalLoanMaster extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PersonalLoanMaster.table, (table) => {
      table.string(PersonalLoanMaster.columnName('id'), 100).primary();
      table.string(PersonalLoanMaster.columnName('lenderId'), 50).notNullable().index();
      table.string(PersonalLoanMaster.columnName('title'), 200).notNullable();
      table.string(PersonalLoanMaster.columnName('icon'), 200);
      table.string(PersonalLoanMaster.columnName('description'), 250);
      table.jsonb(PersonalLoanMaster.columnName('details'));
      table.integer(PersonalLoanMaster.columnName('loanAmount'));
      table.string(PersonalLoanMaster.columnName('keyHighlight'), 200);
      table.string(PersonalLoanMaster.columnName('ctaText'), 100);
      table.string(PersonalLoanMaster.columnName('ctaUrl'), 500);
      table.boolean(PersonalLoanMaster.columnName('isActive')).defaultTo(true);
      table.integer(PersonalLoanMaster.columnName('order')).notNullable();
      table.jsonb(PersonalLoanMaster.columnName('meta'));

      table.dateTime(PersonalLoanMaster.columnName('createdAt')).index();
      table.dateTime(PersonalLoanMaster.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PersonalLoanMaster.table);
  }
}
