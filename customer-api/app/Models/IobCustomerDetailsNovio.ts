import { DateTime } from 'luxon';
import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CustomerTypeEnum } from 'Contracts/enums/Iob';
import { LeadAttributionType } from 'Contracts/types/Customer';

export type IobCustomerDetailsNovioMetaType = {
  customerPrecheckInitiatedAt: DateTime | null;
  customerPrecheckCompletedAt: DateTime | null;
  ntbVerificationInitiatedAt: DateTime | null;
  ntbVerificationCompletedAt: DateTime | null;
  dedupeCustomerId: string;
  customerType: CustomerTypeEnum;
  userId: string;
  hasExistingFdInBank: boolean;
  transactionId: string;
  bankVerificationTimestamp: DateTime | null;
  vkycInitiatedAt: DateTime | null;
  vkycLinkGeneratedAt: DateTime | null;
  vkycApprovedAt: DateTime | null;
  vkycReferenceNo: string;
  vkycToken: string;
  vkycUrl: string;
  cifCustomerId: string;
  isgCardCreationAccountNo: string;
  maskedCardNumber: string;
  lastFdPaymentSuccessAt: DateTime | null;
  fdRetrycount: number | null;
  pennyDropMerchantTxnDate: string;
  aadhaarSuccessAt: DateTime | null;
  applicationReferenceNo: string;
  panValidationError?: Array<{ field: string; message: string }> | null;
  advisorCode: string;
  leadDate: string;
  assignedAdvisor: string;
  organizationCode: string;
  organizationName: string;
  currentRelationshipManagerName: string;
  regionalSalesManagerName: string;
  channelName: string;
  submitDate: string;
  leadAttributions?: Partial<LeadAttributionType>;
  initialFdAmount: string;
};

export default class IobCustomerDetailsNovio extends BaseNumberIdModel {
  public static table = 'tbl_iob_customer_details_novio';

  public get disableAuditLog(): boolean {
    return true;
  }

  public get disableIdGeneration(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public code: string | null;

  @column()
  public mobile: number;

  @column()
  public pan: string;

  @column()
  public fullName: string;

  @column()
  public credilioLeadId: number;

  @column()
  public status: string;

  @column()
  public subStatus: string | null;

  @column()
  public fdAmount: number | null;

  @column()
  public cardIssued: boolean;

  @column.dateTime()
  public cardIssuedDate: DateTime | null;

  @column()
  public cardClosed: boolean;

  @column.dateTime()
  public cardClosedDate: DateTime | null;

  @column.dateTime()
  public rejectedDate: DateTime | null;

  @column.dateTime()
  public fdPaymentSuccessAt: DateTime | null;

  @column()
  public simBindingInitiated: boolean;

  @column()
  public simBindingInitiatedCount: number;

  @column()
  public simBindingCompleted: boolean;

  @column()
  public simBindingInfo: Record<string, unknown>;

  @column()
  public simBindingHash: string | null;

  @column()
  public simBindingStatus: string;

  @column.dateTime()
  public simBindingHashCreatedAt: DateTime | null;

  @column.dateTime()
  public simBindingBindCreatedAt: DateTime | null;

  @column()
  public biometricEnabled: boolean;

  @column()
  public mpinSetup: boolean;

  @column()
  public isMpinValidated: boolean;

  @column()
  public mpinRetryCount: number;

  @column.dateTime()
  public mpinLastRetryAt: DateTime | null;

  @column()
  public mpinLocked: boolean;

  @column.dateTime()
  public mpinLockedAt: DateTime | null;

  @column()
  public mpinResetCount: number;

  @column.dateTime()
  public mpinLastResetAt: DateTime | null;

  @column()
  public mpinResetLocked: boolean;

  @column.dateTime()
  public mpinResetLockedAt: DateTime | null;

  @column()
  public mpinPanRetryCount: number;

  @column.dateTime()
  public mpinPanLastRetryAt: DateTime | null;

  @column()
  public mpinPanLocked: boolean;

  @column.dateTime()
  public mpinPanLockedAt: DateTime | null;

  @column()
  public creditCardVariant: string;

  @column()
  public creditCardUtilization: number;

  @column()
  public virtualCardActivated: boolean;

  @column.dateTime()
  public cardActivationDate: DateTime | null;

  @column()
  public isRefundInitiated: boolean;

  @column.dateTime()
  public refundInitiatedAt: DateTime | null;

  @column()
  public isRefundSuccess: boolean;

  @column.dateTime()
  public refundSuccessAt: DateTime | null;

  @column.dateTime()
  public refundFailureAt: DateTime | null;

  @column()
  public meta: Partial<IobCustomerDetailsNovioMetaType> | null;
}
