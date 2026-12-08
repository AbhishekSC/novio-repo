import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetails from 'App/Models/SbmCustomerDetail';

export default class CreateSbmCustomerDetails extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmCustomerDetails.table, (table) => {
      table.bigInteger(SbmCustomerDetails.columnName('id')).primary();
      table.bigInteger(SbmCustomerDetails.columnName('customerId')).notNullable().index();
      table.string(SbmCustomerDetails.columnName('email'), 100).unique().index();
      table.bigInteger(SbmCustomerDetails.columnName('mobile')).notNullable().index();
      table.string(SbmCustomerDetails.columnName('status'), 100).index();
      table.string(SbmCustomerDetails.columnName('subStatus'), 200);
      table.boolean(SbmCustomerDetails.columnName('termsAndConditions'));
      table.dateTime(SbmCustomerDetails.columnName('termsAndConditionDate'));
      table.bigInteger(SbmCustomerDetails.columnName('credilioLeadId'));
      table.boolean(SbmCustomerDetails.columnName('simBindingInitiated')).defaultTo(false);
      table.boolean(SbmCustomerDetails.columnName('simBindingCompleted')).defaultTo(false);
      table.jsonb(SbmCustomerDetails.columnName('simBindingInfo'));
      table.text(SbmCustomerDetails.columnName('simBindingHash'));
      table.dateTime(SbmCustomerDetails.columnName('simBindingHashCreatedAt'));
      table.dateTime(SbmCustomerDetails.columnName('simBindingBindCreatedAt'));
      table.string(SbmCustomerDetails.columnName('simBindingStatus'));
      table.boolean(SbmCustomerDetails.columnName('biometricEnabled')).defaultTo(false);
      table.integer(SbmCustomerDetails.columnName('mpinRetryCount'));
      table.dateTime(SbmCustomerDetails.columnName('mpinLastRetryAt'));
      table.boolean(SbmCustomerDetails.columnName('mpinLocked'));
      table.dateTime(SbmCustomerDetails.columnName('mpinLockedAt'));
      table.boolean(SbmCustomerDetails.columnName('mpinSetup'));
      table.boolean(SbmCustomerDetails.columnName('isMpinValidated'));
      table.boolean(SbmCustomerDetails.columnName('isVirtualCardActivated'));
      table.dateTime(SbmCustomerDetails.columnName('virtualCardActivationDate'));
      table.integer(SbmCustomerDetails.columnName('mpinResetCount'));
      table.dateTime(SbmCustomerDetails.columnName('mpinLastResetAt'));
      table.boolean(SbmCustomerDetails.columnName('mpinResetLocked'));
      table.dateTime(SbmCustomerDetails.columnName('mpinResetLockedAt'));
      table.integer(SbmCustomerDetails.columnName('mpinPanRetryCount'));
      table.dateTime(SbmCustomerDetails.columnName('mpinPanLastRetryAt'));
      table.boolean(SbmCustomerDetails.columnName('mpinPanLocked'));
      table.dateTime(SbmCustomerDetails.columnName('mpinPanLockedAt'));
      table.boolean(SbmCustomerDetails.columnName('cardIssued'));
      table.string(SbmCustomerDetails.columnName('cardId'));
      table.string(SbmCustomerDetails.columnName('bankApplicationReferenceNo'), 50);

      table.dateTime(SbmCustomerDetails.columnName('createdAt')).index();
      table.dateTime(SbmCustomerDetails.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmCustomerDetails.table);
  }
}
