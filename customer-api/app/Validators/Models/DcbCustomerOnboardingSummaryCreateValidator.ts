import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import DcbCustomerOnboardingSummary from 'App/Models/DcbCustomerOnboardingSummary';
import { CustomerOnboardingVkycStatusEnum } from 'Contracts/enums/Customer';

export default class DcbCustomerOnboardingSummaryCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([
      rules.exists({ table: Customer.table, column: 'id' }),
      rules.unique({ table: DcbCustomerOnboardingSummary.table, column: 'customer_id' }),
    ]),
    journeyStartDate: schema.date.optional(),
    latestEventName: schema.string.optional(),
    latestEventCode: schema.string.optional(),
    latestEventType: schema.string.optional(),
    latestEventStatus: schema.string.optional(),
    latestEventMessage: schema.string.optional(),
    latestErrorReason: schema.string.optional(),
    latestErrorDescription: schema.string.optional(),
    latestWebhookDate: schema.date.optional(),
    firstFdPaymentDate: schema.date.optional(),
    lastFdPaymentDate: schema.date.optional(),
    firstAadhaarDate: schema.date.optional(),
    lastAadhaarDate: schema.date.optional(),
    vkycAttempts: schema.number.optional(),
    vkycFirstAttemptDate: schema.date.optional(),
    vkycLastAttemptDate: schema.date.optional(),
    agentNotFoundCount: schema.number.optional(),
    vkycCompletionDate: schema.date.optional(),
    vkycIssueCount: schema.number.optional(),
    vkycIssueReason: schema.string.optional(),
    vkycIssueMessage: schema.string.optional(),
    vkycRejectCount: schema.number.optional(),
    vkycRejectReason: schema.string.optional(),
    vkycFirstRejectionDate: schema.date.optional(),
    vkycLastRejectionDate: schema.date.optional(),
    isVkycSkipped: schema.boolean.optional(),
    refundInitiated: schema.boolean.optional(),
    refundDate: schema.date.optional(),
    vkycStatus: schema.enum.optional(Object.values(CustomerOnboardingVkycStatusEnum)),
    isPermanentRejected: schema.boolean.optional(),
  });

  public messages = {
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'customerId.unique': 'An onboarding summary already exists for this customer.',
  };
}
