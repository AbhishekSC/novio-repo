import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class CreateCustomer extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Customer.table, (table) => {
      table.bigInteger(Customer.columnName('id')).primary();
      table.string(Customer.columnName('code'), 20).notNullable().index();
      table.string(Customer.columnName('fullName'), 150).notNullable();
      table.string(Customer.columnName('lastName'), 150).notNullable();
      table.string(Customer.columnName('pan'), 10).notNullable().unique().index();
      table.string(Customer.columnName('fatherName'), 150);
      table.string(Customer.columnName('gender'), 10);
      table.string(Customer.columnName('status'), 10);
      table.string(Customer.columnName('salutation'), 5);
      table.string(Customer.columnName('email'), 100).unique();
      table.integer(Customer.columnName('pincode'));
      table.string(Customer.columnName('employmentType'), 50);
      table.date(Customer.columnName('birthDate'));
      table.string(Customer.columnName('companyName'), 100);
      table.string(Customer.columnName('primaryBankId'), 100);
      table.string(Customer.columnName('secondaryBankId'));
      table.integer(Customer.columnName('annualIncome'));
      table.integer(Customer.columnName('netMonthlySalary'));
      table.string(Customer.columnName('officeEmail'), 100).unique();
      table.string(Customer.columnName('highestEducation'), 50);
      table.boolean(Customer.columnName('indianNationality'));
      table.string(Customer.columnName('typeOfIndustry'), 50);
      table.boolean(Customer.columnName('isTermsAccepted'));
      table.jsonb(Customer.columnName('meta'));
      table.dateTime(Customer.columnName('registrationStartDate')).notNullable().index();

      table.dateTime(Customer.columnName('createdAt')).index();
      table.dateTime(Customer.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Customer.table);
  }
}
