import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';

export default class CreateIobCustomerDetailsNovio extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobCustomerDetailsNovio.table, (table) => {
      table.bigInteger(IobCustomerDetailsNovio.columnName('id')).primary();
      table.bigInteger(IobCustomerDetailsNovio.columnName('customerId')).notNullable().index();
      table.bigInteger(IobCustomerDetailsNovio.columnName('mobile')).notNullable().index();
      table.string(IobCustomerDetailsNovio.columnName('pan'), 10).index();
      table.string(IobCustomerDetailsNovio.columnName('fullName'), 100);
      table.bigInteger(IobCustomerDetailsNovio.columnName('credilioLeadId')).index();
      table.decimal(IobCustomerDetailsNovio.columnName('fdAmount'), 12, 2);
      table.boolean(IobCustomerDetailsNovio.columnName('cardIssued')).defaultTo(false).index();
      table.dateTime(IobCustomerDetailsNovio.columnName('cardIssuedDate')).index();
      table.dateTime(IobCustomerDetailsNovio.columnName('rejectedDate')).index();
      table.dateTime(IobCustomerDetailsNovio.columnName('fdPaymentSuccessAt'));

      // Sim Binding columns
      table.boolean(IobCustomerDetailsNovio.columnName('simBindingInitiated')).defaultTo(false);
      table.integer(IobCustomerDetailsNovio.columnName('simBindingInitiatedCount')).defaultTo(0);
      table.boolean(IobCustomerDetailsNovio.columnName('simBindingCompleted')).defaultTo(false);
      table.jsonb(IobCustomerDetailsNovio.columnName('simBindingInfo'));
      table.string(IobCustomerDetailsNovio.columnName('simBindingHash'), 255).index();
      table.string(IobCustomerDetailsNovio.columnName('simBindingStatus'), 50).index();
      table.dateTime(IobCustomerDetailsNovio.columnName('simBindingHashCreatedAt'));
      table.dateTime(IobCustomerDetailsNovio.columnName('simBindingBindCreatedAt'));
      table.boolean(IobCustomerDetailsNovio.columnName('biometricEnabled')).defaultTo(false);

      // MPIN columns
      table.boolean(IobCustomerDetailsNovio.columnName('mpinSetup')).defaultTo(false);
      table.boolean(IobCustomerDetailsNovio.columnName('isMpinValidated')).defaultTo(false);
      table.integer(IobCustomerDetailsNovio.columnName('mpinRetryCount')).defaultTo(0);
      table.dateTime(IobCustomerDetailsNovio.columnName('mpinLastRetryAt'));
      table.boolean(IobCustomerDetailsNovio.columnName('mpinLocked')).defaultTo(false);
      table.dateTime(IobCustomerDetailsNovio.columnName('mpinLockedAt'));
      table.integer(IobCustomerDetailsNovio.columnName('mpinResetCount')).defaultTo(0);
      table.dateTime(IobCustomerDetailsNovio.columnName('mpinLastResetAt'));
      table.boolean(IobCustomerDetailsNovio.columnName('mpinResetLocked')).defaultTo(false);
      table.dateTime(IobCustomerDetailsNovio.columnName('mpinResetLockedAt'));
      table.integer(IobCustomerDetailsNovio.columnName('mpinPanRetryCount')).defaultTo(0);
      table.dateTime(IobCustomerDetailsNovio.columnName('mpinPanLastRetryAt'));
      table.boolean(IobCustomerDetailsNovio.columnName('mpinPanLocked')).defaultTo(false);
      table.dateTime(IobCustomerDetailsNovio.columnName('mpinPanLockedAt'));

      // Card variant / activation columns
      table.string(IobCustomerDetailsNovio.columnName('creditCardVariant'), 50);
      table.decimal(IobCustomerDetailsNovio.columnName('creditCardUtilization'), 5, 2);
      table.boolean(IobCustomerDetailsNovio.columnName('virtualCardActivated')).defaultTo(false).index();
      table.timestamp(IobCustomerDetailsNovio.columnName('cardActivationDate'));

      // Refund columns
      table.boolean(IobCustomerDetailsNovio.columnName('isRefundInitiated')).defaultTo(false);
      table.dateTime(IobCustomerDetailsNovio.columnName('refundInitiatedAt'));
      table.boolean(IobCustomerDetailsNovio.columnName('isRefundSuccess')).defaultTo(false);
      table.dateTime(IobCustomerDetailsNovio.columnName('refundSuccessAt'));
      table.dateTime(IobCustomerDetailsNovio.columnName('refundFailureAt'));

      table.dateTime(IobCustomerDetailsNovio.columnName('createdAt')).index();
      table.dateTime(IobCustomerDetailsNovio.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobCustomerDetailsNovio.table);
  }
}
