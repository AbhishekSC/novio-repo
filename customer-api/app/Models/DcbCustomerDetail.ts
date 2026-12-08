import { DateTime } from 'luxon';
import { belongsTo, BelongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import Customer from './Customer';
import { SimBindingDeviceInfo } from 'Contracts/types/SimBinding';
import { SimBindingStatusEnum } from 'Contracts/enums/SimBinding';
import { DcbCustomerStatusEnum, DcbCustomerSubStatusEnum } from 'Contracts/enums/DcbSpense';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import BaseNumberIdModel from './BaseNumberIdModel';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { SimBindingServiceProviderEnum } from 'Contracts/enums/Sms';
import { LeadAttributionType } from 'Contracts/types/Customer';

export type DcbCustomerDetailsMetaType = {
  approvedDate: string;
  submitDate: string;
  rejectedDate: string;
  cardIssuedDate: string;
  webResumeLink: string;
  aadhaarExpiryDate: string;
  isAadharCompleted: boolean;
  fdApplicationFlow: string;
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
  webSource?: string;
  initialFdAmount: string;
  leadAttributions?: Partial<LeadAttributionType>;
};

export default class DcbCustomerDetail extends BaseNumberIdModel {
  public static table = 'tbl_dcb_customer_details';

  @column()
  public customerId: number;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @column()
  public email: string;

  @column()
  public mobile: number;

  @column()
  public status: DcbCustomerStatusEnum;

  @column()
  public subStatus: DcbCustomerSubStatusEnum | string | null;

  @column()
  public termsAndConditions: boolean;

  @column()
  public termsAndConditionDate: DateTime;

  @column()
  public credilioLeadId: number;

  @column()
  public dcbSpenseUserId: string;

  @column()
  public cardIssued: boolean;

  @column()
  public cardId: string | undefined;

  @column()
  public simBindingInitiated: boolean;

  @column()
  public mpinLocked: boolean;

  @column.dateTime()
  public mpinLockedAt: DateTime;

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
  public mpinSetup: boolean;

  @column()
  public isMpinValidated: boolean;

  @column()
  public isVirtualCardActivated: boolean;

  @column()
  public virtualCardActivationDate: DateTime;

  @column()
  public bankApplicationReferenceNo: string;

  @column()
  public meta: Partial<DcbCustomerDetailsMetaType>;

  @column()
  public dcbSpenseCreatedAt: DateTime | null;

  @column()
  public cardIssuedDate: DateTime | string;

  @column()
  public dcbSpenseDeviceBindingStatus: boolean;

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
  public creditCardVariant: SecuredCreditCardVariantEnum;

  @column()
  public entityId: string;

  @column()
  public gclId: string | null;

  @column()
  public homeJourneyExperience: string;
}
