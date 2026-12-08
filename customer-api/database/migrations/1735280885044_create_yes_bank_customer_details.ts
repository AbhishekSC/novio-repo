import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';

export default class CreateYesBankCustomerDetails extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(YesBankCustomerDetail.table, (table) => {
      table.bigInteger(YesBankCustomerDetail.columnName('id')).primary();

      table.bigInteger(YesBankCustomerDetail.columnName('credilioLeadId')).notNullable();
      table.bigInteger(YesBankCustomerDetail.columnName('mobile')).notNullable().index().unique();
      table.string(YesBankCustomerDetail.columnName('applicationReferenceNumber')).nullable();
      table.string(YesBankCustomerDetail.columnName('productCode')).notNullable();
      table.boolean(YesBankCustomerDetail.columnName('isConsentVerified')).notNullable().defaultTo(false);
      table.dateTime(YesBankCustomerDetail.columnName('consentDate'));
      table.boolean(YesBankCustomerDetail.columnName('isCardActivated')).notNullable().defaultTo(false);
      table.dateTime(YesBankCustomerDetail.columnName('cardActivationDate'));
      table.string(YesBankCustomerDetail.columnName('consentId'), 100).nullable();
      table.string(YesBankCustomerDetail.columnName('customerKey'), 100).nullable();
      table.string(YesBankCustomerDetail.columnName('accountKey'), 100).nullable();
      table.string(YesBankCustomerDetail.columnName('resumeLink')).nullable();
      table.bigInteger(YesBankCustomerDetail.columnName('customerId')).index();
      table.boolean(YesBankCustomerDetail.columnName('isCardIssued')).defaultTo(false);
      table.dateTime(YesBankCustomerDetail.columnName('cardIssuedDate')).nullable();
      table.string(YesBankCustomerDetail.columnName('status')).nullable();
      table.string(YesBankCustomerDetail.columnName('source')).nullable();
      table.boolean(YesBankCustomerDetail.columnName('termsAndCondition')).nullable();
      table.date(YesBankCustomerDetail.columnName('termsAndConditionDate')).nullable();

      table.dateTime(YesBankCustomerDetail.columnName('createdAt')).index();
      table.dateTime(YesBankCustomerDetail.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(YesBankCustomerDetail.table);
  }
}
