import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

export default class CreateIobCustomerDetail extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobCustomerDetail.table, (table) => {
      table.bigInteger(IobCustomerDetail.columnName('id')).primary();
      table.bigInteger(IobCustomerDetail.columnName('customerId')).notNullable().index();
      table.bigInteger(IobCustomerDetail.columnName('mobile')).notNullable().index();
      table.string(IobCustomerDetail.columnName('pan'), 10).index();
      table.string(IobCustomerDetail.columnName('fullName'), 100);
      table.string(IobCustomerDetail.columnName('lastName'), 100);
      table.date(IobCustomerDetail.columnName('birthDate'));
      table.string(IobCustomerDetail.columnName('email'), 100).index();
      table.string(IobCustomerDetail.columnName('gender'), 20);
      table.string(IobCustomerDetail.columnName('status'), 100).index();
      table.string(IobCustomerDetail.columnName('subStatus'), 100).index();
      table.bigInteger(IobCustomerDetail.columnName('credilioLeadId')).index();
      table.boolean(IobCustomerDetail.columnName('cardIssued')).defaultTo(false).index();
      table.dateTime(IobCustomerDetail.columnName('cardIssuedDate')).index();
      table.string(IobCustomerDetail.columnName('bankApplicationReferenceNo'), 100);
      table.jsonb(IobCustomerDetail.columnName('meta'));
      table.string(IobCustomerDetail.columnName('maritalStatus'), 50);
      table.string(IobCustomerDetail.columnName('spouseName'), 100);
      table.string(IobCustomerDetail.columnName('fatherName'), 100);
      table.string(IobCustomerDetail.columnName('motherName'), 100);
      table.string(IobCustomerDetail.columnName('religion'), 50);
      table.string(IobCustomerDetail.columnName('socialStatus'), 50);
      table.jsonb(IobCustomerDetail.columnName('permanentAddress'));
      table.jsonb(IobCustomerDetail.columnName('communicationAddress'));
      table.string(IobCustomerDetail.columnName('nomineeFullName'), 100);
      table.date(IobCustomerDetail.columnName('nomineeBirthDate'));
      table.string(IobCustomerDetail.columnName('relationshipWithNominee'), 50);
      table.jsonb(IobCustomerDetail.columnName('nomineeAddress'));
      table.string(IobCustomerDetail.columnName('nameOnCard'), 100);
      table.string(IobCustomerDetail.columnName('employmentType'), 50);
      table.string(IobCustomerDetail.columnName('sourceOfIncome'), 100);
      table.integer(IobCustomerDetail.columnName('monthlySalary'));
      table.integer(IobCustomerDetail.columnName('annualIncome'));
      table.string(IobCustomerDetail.columnName('highestQualification'), 100);
      table.dateTime(IobCustomerDetail.columnName('termsAndConditionDate'));

      // Sim Binding columns
      table.boolean(IobCustomerDetail.columnName('simBindingInitiated')).defaultTo(false);
      table.integer(IobCustomerDetail.columnName('simBindingInitiatedCount')).defaultTo(0);
      table.boolean(IobCustomerDetail.columnName('simBindingCompleted')).defaultTo(false);
      table.jsonb(IobCustomerDetail.columnName('simBindingInfo'));
      table.string(IobCustomerDetail.columnName('simBindingHash'), 255).index();
      table.string(IobCustomerDetail.columnName('simBindingStatus'), 50).index();
      table.dateTime(IobCustomerDetail.columnName('simBindingHashCreatedAt'));
      table.dateTime(IobCustomerDetail.columnName('simBindingBindCreatedAt'));
      table.boolean(IobCustomerDetail.columnName('biometricEnabled')).defaultTo(false);

      // MPIN columns
      table.integer(IobCustomerDetail.columnName('mpinRetryCount')).defaultTo(0);
      table.dateTime(IobCustomerDetail.columnName('mpinLastRetryAt'));
      table.boolean(IobCustomerDetail.columnName('mpinLocked')).defaultTo(false);
      table.dateTime(IobCustomerDetail.columnName('mpinLockedAt'));
      table.boolean(IobCustomerDetail.columnName('mpinSetup')).defaultTo(false);
      table.boolean(IobCustomerDetail.columnName('isMpinValidated')).defaultTo(false);
      table.integer(IobCustomerDetail.columnName('mpinResetCount')).defaultTo(0);
      table.dateTime(IobCustomerDetail.columnName('mpinLastResetAt'));
      table.boolean(IobCustomerDetail.columnName('mpinResetLocked')).defaultTo(false);
      table.dateTime(IobCustomerDetail.columnName('mpinResetLockedAt'));
      table.integer(IobCustomerDetail.columnName('mpinPanRetryCount')).defaultTo(0);
      table.dateTime(IobCustomerDetail.columnName('mpinPanLastRetryAt'));
      table.boolean(IobCustomerDetail.columnName('mpinPanLocked')).defaultTo(false);
      table.dateTime(IobCustomerDetail.columnName('mpinPanLockedAt'));

      table.dateTime(IobCustomerDetail.columnName('createdAt')).index();
      table.dateTime(IobCustomerDetail.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobCustomerDetail.table);
  }
}
