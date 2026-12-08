import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerOnboardingSummary from 'App/Models/SbmCustomerOnboardingSummary';

export default class CreateSbmCustomerOnboardingSummaries extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmCustomerOnboardingSummary.table, (table) => {
      table.bigInteger(SbmCustomerOnboardingSummary.columnName('id')).primary();
      table.bigInteger(SbmCustomerOnboardingSummary.columnName('customerId')).index().notNullable();
      table.dateTime(SbmCustomerOnboardingSummary.columnName('journeyStartDate')).index();
      table.string(SbmCustomerOnboardingSummary.columnName('latestEventName')).index();
      table.string(SbmCustomerOnboardingSummary.columnName('latestEventCode')).index();
      table.string(SbmCustomerOnboardingSummary.columnName('latestEventType')).index();
      table.string(SbmCustomerOnboardingSummary.columnName('latestEventStatus')).index();
      table.text(SbmCustomerOnboardingSummary.columnName('latestEventMessage'));
      table.text(SbmCustomerOnboardingSummary.columnName('latestErrorReason'));
      table.text(SbmCustomerOnboardingSummary.columnName('latestErrorDescription'));
      table.dateTime(SbmCustomerOnboardingSummary.columnName('latestWebhookDate')).index();

      table.dateTime(SbmCustomerOnboardingSummary.columnName('firstFdPaymentDate')).index();
      table.dateTime(SbmCustomerOnboardingSummary.columnName('lastFdPaymentDate')).index();

      table.dateTime(SbmCustomerOnboardingSummary.columnName('firstAadhaarDate')).index();
      table.dateTime(SbmCustomerOnboardingSummary.columnName('lastAadhaarDate')).index();
      table.integer(SbmCustomerOnboardingSummary.columnName('vkycAttempts')).defaultTo(0);
      table.dateTime(SbmCustomerOnboardingSummary.columnName('vkycFirstAttemptDate')).index();
      table.dateTime(SbmCustomerOnboardingSummary.columnName('vkycLastAttemptDate')).index();

      table.integer(SbmCustomerOnboardingSummary.columnName('agentNotFoundCount')).defaultTo(0);
      table.dateTime(SbmCustomerOnboardingSummary.columnName('vkycCompletionDate')).index();

      table.integer(SbmCustomerOnboardingSummary.columnName('vkycIssueCount')).defaultTo(0);
      table.text(SbmCustomerOnboardingSummary.columnName('vkycIssueReason'));
      table.text(SbmCustomerOnboardingSummary.columnName('vkycIssueMessage'));

      table.integer(SbmCustomerOnboardingSummary.columnName('vkycRejectCount')).defaultTo(0);
      table.text(SbmCustomerOnboardingSummary.columnName('vkycRejectReason'));
      table.dateTime(SbmCustomerOnboardingSummary.columnName('vkycFirstRejectionDate')).index();
      table.dateTime(SbmCustomerOnboardingSummary.columnName('vkycLastRejectionDate')).index();

      table.boolean(SbmCustomerOnboardingSummary.columnName('isVkycSkipped')).defaultTo(false).index();

      table.boolean(SbmCustomerOnboardingSummary.columnName('refundInitiated')).defaultTo(false).index();
      table.dateTime(SbmCustomerOnboardingSummary.columnName('refundDate')).index();

      table.dateTime(SbmCustomerOnboardingSummary.columnName('createdAt')).index();
      table.dateTime(SbmCustomerOnboardingSummary.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmCustomerOnboardingSummary.table);
  }
}
