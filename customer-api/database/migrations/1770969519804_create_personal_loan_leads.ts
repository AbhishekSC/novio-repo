import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PersonalLoanLead from 'App/Models/PersonalLoanLead';

export default class CreatePersonalLoanLeads extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PersonalLoanLead.table, (table) => {
      table.string(PersonalLoanLead.columnName('id')).primary();

      table.string(PersonalLoanLead.columnName('lenderId'), 50).nullable().index();
      table.bigInteger(PersonalLoanLead.columnName('customerId')).notNullable().index();
      table.string(PersonalLoanLead.columnName('status'), 50).notNullable().index();

      table.dateTime(PersonalLoanLead.columnName('createdAt')).index();
      table.dateTime(PersonalLoanLead.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PersonalLoanLead.table);
  }
}
