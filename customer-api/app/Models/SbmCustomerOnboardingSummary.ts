import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';

export default class SbmCustomerOnboardingSummary extends BaseNumberIdModel {
  public static table = 'tbl_sbm_customer_onboarding_summaries';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public journeyStartDate: DateTime;

  @column()
  public latestEventName: string;

  @column()
  public latestEventCode: string;

  @column()
  public latestEventType: string;

  @column()
  public latestEventStatus: string;

  @column()
  public latestEventMessage: string;

  @column()
  public latestErrorReason: string;

  @column()
  public latestErrorDescription: string;

  @column()
  public latestWebhookDate: DateTime;

  @column()
  public firstFdPaymentDate: DateTime;

  @column()
  public lastFdPaymentDate: DateTime;

  @column()
  public firstAadhaarDate: DateTime;

  @column()
  public lastAadhaarDate: DateTime;

  @column()
  public vkycAttempts: number;

  @column()
  public vkycFirstAttemptDate: DateTime;

  @column()
  public vkycLastAttemptDate: DateTime;

  @column()
  public agentNotFoundCount: number;

  @column()
  public vkycCompletionDate: DateTime;

  @column()
  public vkycIssueCount: number;

  @column()
  public vkycIssueReason: string;

  @column()
  public vkycIssueMessage: string;

  @column()
  public vkycRejectCount: number;

  @column()
  public vkycRejectReason: string;

  @column()
  public vkycFirstRejectionDate: DateTime;

  @column()
  public vkycLastRejectionDate: DateTime;

  @column()
  public isVkycSkipped: boolean;

  @column()
  public refundInitiated: boolean;

  @column()
  public refundDate: DateTime | null;

  @column()
  public vkycStatus: string;

  @column()
  public isPermanentRejected: boolean;
}
