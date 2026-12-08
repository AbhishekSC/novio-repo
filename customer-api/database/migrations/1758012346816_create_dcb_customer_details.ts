import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DcbCustomerDetail.table, (table) => {
      table.bigInteger(DcbCustomerDetail.columnName('id')).primary();
      table.bigInteger(DcbCustomerDetail.columnName('customerId')).notNullable().index();
      table.string(DcbCustomerDetail.columnName('email'), 100).unique().index();
      table.bigInteger(DcbCustomerDetail.columnName('mobile')).notNullable().index();
      table.string(DcbCustomerDetail.columnName('status'), 100).index();
      table.string(DcbCustomerDetail.columnName('subStatus'), 200);
      table.boolean(DcbCustomerDetail.columnName('termsAndConditions'));
      table.dateTime(DcbCustomerDetail.columnName('termsAndConditionDate'));
      table.bigInteger(DcbCustomerDetail.columnName('credilioLeadId')).index();
      table.string(DcbCustomerDetail.columnName('dcbSpenseUserId'), 50).notNullable().index();

      table.boolean(DcbCustomerDetail.columnName('cardIssued')).index();
      table.string(DcbCustomerDetail.columnName('cardId'));
      table.bigInteger(DcbCustomerDetail.columnName('creditCardThreshold'));
      table.bigInteger(DcbCustomerDetail.columnName('creditCardUtilization'));
      table.boolean(DcbCustomerDetail.columnName('creditCardClosureInitiated'));
      table.dateTime(DcbCustomerDetail.columnName('creditCardClosureInitiatedAt'));
      table.boolean(DcbCustomerDetail.columnName('creditCardClosureWithdraw'));
      table.dateTime(DcbCustomerDetail.columnName('creditCardClosureWithdrawAt'));
      table.dateTime(DcbCustomerDetail.columnName('cardIssuedDate')).index();
      table.boolean(DcbCustomerDetail.columnName('isVirtualCardActivated'));
      table.dateTime(DcbCustomerDetail.columnName('virtualCardActivationDate'));

      table.boolean(DcbCustomerDetail.columnName('simBindingInitiated')).defaultTo(false);
      table.integer(DcbCustomerDetail.columnName('simBindingInitiatedCount'));
      table.boolean(DcbCustomerDetail.columnName('simBindingCompleted')).defaultTo(false);
      table.jsonb(DcbCustomerDetail.columnName('simBindingInfo'));
      table.text(DcbCustomerDetail.columnName('simBindingHash'));
      table.string(DcbCustomerDetail.columnName('simBindingStatus'));
      table.dateTime(DcbCustomerDetail.columnName('simBindingHashCreatedAt'));
      table.dateTime(DcbCustomerDetail.columnName('simBindingBindCreatedAt'));

      table.integer(DcbCustomerDetail.columnName('mpinRetryCount'));
      table.dateTime(DcbCustomerDetail.columnName('mpinLastRetryAt'));
      table.boolean(DcbCustomerDetail.columnName('mpinLocked'));
      table.dateTime(DcbCustomerDetail.columnName('mpinLockedAt'));
      table.boolean(DcbCustomerDetail.columnName('mpinSetup'));
      table.boolean(DcbCustomerDetail.columnName('isMpinValidated'));

      table.boolean(DcbCustomerDetail.columnName('biometricEnabled')).defaultTo(false);
      table.string(DcbCustomerDetail.columnName('bankApplicationReferenceNo'), 100);
      table.jsonb(DcbCustomerDetail.columnName('meta'));
      table.string(DcbCustomerDetail.columnName('journeyType')).index();
      table.dateTime(DcbCustomerDetail.columnName('dcbSpenseCreatedAt'));
      table.boolean(DcbCustomerDetail.columnName('dcbSpenseDeviceBindingStatus'));
      table.string(DcbCustomerDetail.columnName('source'));
      table.boolean(DcbCustomerDetail.columnName('isSummaryReprocessed')).defaultTo(false).index();
      table.boolean(DcbCustomerDetail.columnName('isTransactionLedgerReprocessed')).defaultTo(false).index();

      table.dateTime(DcbCustomerDetail.columnName('createdAt')).index();
      table.dateTime(DcbCustomerDetail.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DcbCustomerDetail.table);
  }
}
