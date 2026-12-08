import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import {
  CredilioGildStatusEnum,
  CredilioGildSubStatusEnum,
  CustomerLeadSourceTypeEnum,
  SbmPanFlowTypeEnum,
} from 'Contracts/enums/SbmSpense';
import { EmailSourceEnum } from '../../contracts/enums/Customer';
import Customer from 'App/Models/Customer';
import { SimBindingStatusEnum } from 'Contracts/enums/SimBinding';
import { SimBindingDeviceInfo } from 'Contracts/types/SimBinding';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { SimBindingServiceProviderEnum } from 'Contracts/enums/Sms';
import { LeadAttributionType } from 'Contracts/types/Customer';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

export type SbmCustomerDetailsMetaType = {
  approvedDate: string; // ISO string
  submitDate: string; // ISO string
  rejectedDate: string; // ISO string
  cardIssuedDate: string; // ISO string
  webResumeLink: string;
  aadhaarExpiryDate: string;
  isAadharCompleted: boolean;
  aadharCompletedDate?: string;
  fdApplicationFlow: string;
  bureauFetchUsingSbmConsent: boolean;
  cardVariant: SecuredCreditCardVariantEnum;
  fdAmount: string;
  // Credilio Lead Details
  leadDate?: string;
  advisorCode?: string;
  assignedAdvisor?: string;
  organizationCode?: string;
  organizationName?: string;
  currentRelationshipManagerName?: string;
  regionalSalesManagerName?: string;
  channelName?: string;
  simBindingProvider: SimBindingServiceProviderEnum;
  isSbmVisaUser?: boolean;
  initialFdAmount: string;
  leadAttributions?: Partial<LeadAttributionType>;
  flowType?: SbmPanFlowTypeEnum;
  emailSource?: EmailSourceEnum;
};

export default class SbmCustomerDetail extends BaseNumberIdModel {
  public static table = 'tbl_sbm_customer_details';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @column()
  public email: string;

  @column()
  public mobile: number;

  @column()
  public status: CredilioGildStatusEnum;

  @column()
  public subStatus: CredilioGildSubStatusEnum | null;

  @column()
  public termsAndConditions: boolean;

  @column()
  public termsAndConditionDate: DateTime;

  @column()
  public credilioLeadId: number;

  @column()
  public cardIssued: boolean;

  @column()
  public cardId: string;

  @column()
  public simBindingInitiated: boolean;

  @column()
  public simBindingInitiatedCount: number;

  @column()
  public simBindingCompleted: boolean;

  @column()
  public simBindingInfo: SimBindingDeviceInfo;

  @column()
  public simBindingHash: string | null;

  @column()
  public simBindingStatus: SimBindingStatusEnum;

  @column.dateTime()
  public simBindingHashCreatedAt: DateTime | null;

  @column.dateTime()
  public simBindingBindCreatedAt: DateTime | null;

  @column()
  public biometricEnabled: boolean;

  @column()
  public mpinRetryCount: number;

  @column()
  public mpinLastRetryAt: DateTime | null;

  @column()
  public mpinLocked: boolean;

  @column.dateTime()
  public mpinLockedAt: DateTime;

  @column()
  public mpinSetup: boolean;

  @column()
  public isMpinValidated: boolean;

  @column()
  public mpinResetCount: number;

  @column()
  public mpinLastResetAt: DateTime | null;

  @column()
  public mpinResetLocked: boolean;

  @column()
  public mpinResetLockedAt: DateTime;

  @column()
  public mpinPanRetryCount: number;

  @column()
  public mpinPanLastRetryAt: DateTime | null;

  @column()
  public mpinPanLocked: boolean;

  @column()
  public mpinPanLockedAt: DateTime;

  @column()
  public isVirtualCardActivated: boolean;

  @column()
  public virtualCardActivationDate: DateTime;

  @column()
  public bankApplicationReferenceNo: string;

  @column()
  public entityId: string;

  @column()
  public meta: Partial<SbmCustomerDetailsMetaType>;

  @column()
  public spenseCreatedAt: DateTime | null;

  @column()
  public cardIssuedDate: DateTime | string;

  @column()
  public spenseDeviceBindingStatus: boolean;

  @column()
  public creditCardUtilization: number;

  @column()
  public creditCardThreshold: number;

  @column()
  public journeyType: SpenseJourneyTypeEnum;

  @column()
  public source: CustomerLeadSourceTypeEnum;

  @column()
  public creditCardClosureInitiated: boolean;

  @column()
  public creditCardClosureInitiatedAt: DateTime | string | null;

  @column()
  public creditCardClosureWithdraw: boolean;

  @column()
  public creditCardClosureWithdrawAt: DateTime | string | null;

  @column()
  public isSummaryReprocessed: boolean;

  @column()
  public isTransactionLedgerReprocessed: boolean;

  @column()
  public gclId: string | null;

  @column()
  public homeJourneyExperience: string;

  @column()
  public sbmVersion: SbmVersionEnum | null;
}
