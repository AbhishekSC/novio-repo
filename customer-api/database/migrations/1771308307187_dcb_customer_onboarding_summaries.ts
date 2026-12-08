import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbCustomerOnboardingSummary from 'App/Models/DcbCustomerOnboardingSummary';

export default class CreateDcbCustomerOnboardingSummaries extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DcbCustomerOnboardingSummary.table, (table) => {
      table.bigInteger(DcbCustomerOnboardingSummary.columnName('id')).primary();
      table.bigInteger(DcbCustomerOnboardingSummary.columnName('customerId')).index().notNullable();
      table.dateTime(DcbCustomerOnboardingSummary.columnName('journeyStartDate'));
      table.string(DcbCustomerOnboardingSummary.columnName('latestEventName')).index();
      table.string(DcbCustomerOnboardingSummary.columnName('latestEventCode'));
      table.string(DcbCustomerOnboardingSummary.columnName('latestEventType'));
      table.string(DcbCustomerOnboardingSummary.columnName('latestEventStatus')).index();
      table.text(DcbCustomerOnboardingSummary.columnName('latestEventMessage'));
      table.text(DcbCustomerOnboardingSummary.columnName('latestErrorReason'));
      table.text(DcbCustomerOnboardingSummary.columnName('latestErrorDescription'));
      table.dateTime(DcbCustomerOnboardingSummary.columnName('latestWebhookDate'));
      table.string(DcbCustomerOnboardingSummary.columnName('vkycStatus')).index();
      table.dateTime(DcbCustomerOnboardingSummary.columnName('firstFdPaymentDate'));
      table.dateTime(DcbCustomerOnboardingSummary.columnName('lastFdPaymentDate'));
      table.dateTime(DcbCustomerOnboardingSummary.columnName('firstAadhaarDate'));
      table.dateTime(DcbCustomerOnboardingSummary.columnName('lastAadhaarDate'));
      table.integer(DcbCustomerOnboardingSummary.columnName('vkycAttempts')).index().defaultTo(0);
      table.dateTime(DcbCustomerOnboardingSummary.columnName('vkycFirstAttemptDate'));
      table.dateTime(DcbCustomerOnboardingSummary.columnName('vkycLastAttemptDate'));
      table.integer(DcbCustomerOnboardingSummary.columnName('agentNotFoundCount')).index().defaultTo(0);
      table.dateTime(DcbCustomerOnboardingSummary.columnName('vkycCompletionDate'));
      table.integer(DcbCustomerOnboardingSummary.columnName('vkycIssueCount')).index().defaultTo(0);
      table.text(DcbCustomerOnboardingSummary.columnName('vkycIssueReason'));
      table.text(DcbCustomerOnboardingSummary.columnName('vkycIssueMessage'));
      table.integer(DcbCustomerOnboardingSummary.columnName('vkycRejectCount')).defaultTo(0);
      table.text(DcbCustomerOnboardingSummary.columnName('vkycRejectReason'));
      table.dateTime(DcbCustomerOnboardingSummary.columnName('vkycFirstRejectionDate'));
      table.dateTime(DcbCustomerOnboardingSummary.columnName('vkycLastRejectionDate'));
      table.boolean(DcbCustomerOnboardingSummary.columnName('isVkycSkipped')).defaultTo(false);
      table.boolean(DcbCustomerOnboardingSummary.columnName('refundInitiated')).defaultTo(false);
      table.dateTime(DcbCustomerOnboardingSummary.columnName('refundDate'));
      table.dateTime(DcbCustomerOnboardingSummary.columnName('createdAt')).index();
      table.dateTime(DcbCustomerOnboardingSummary.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DcbCustomerOnboardingSummary.table);
  }
}
