import { DateTime } from 'luxon';
import { column, computed, afterUpdate } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import {
  CustomerTypeEnum,
  IobEmploymentTypeEnum,
  IobFdVariationEnum,
  IobStatusEnum,
  IobSubStatusEnum,
  IOBVkycTargetEnum,
} from 'Contracts/enums/Iob';
import { AddressType } from 'Contracts/types/Iob';
import { SimBindingStatusEnum } from 'Contracts/enums/SimBinding';
import { SimBindingDeviceInfo } from 'Contracts/types/SimBinding';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import IobCustomerDetailsNovio from './IobCustomerDetailsNovio';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';
import { LeadAttributionType } from 'Contracts/types/Customer';

export type IobCustomerDetailMetaType = Partial<{
  customerPrecheckInitiatedAt: DateTime | null;
  customerPrecheckCompletedAt: DateTime | null;
  ntbVerificationInitiatedAt: DateTime | null;
  ntbVerificationCompletedAt: DateTime | null;
  dedupeCustomerId: string;
  customerType: CustomerTypeEnum;
  userId: string;
  hasExistingFdInBank: boolean;
  stan: string;
  rrn: string;
  fdAmount: number;
  transactionId: string;
  aadhaarReferenceNumber: string;
  bankAccountNumber: string;
  bankIfscCode: string;
  bankAccountHolderName: string;
  bankVerificationTimestamp: DateTime | null;
  isVkycInitiated: boolean;
  vkycInitiatedAt: DateTime | null;
  vkycLinkGeneratedAt: DateTime | null;
  vkycRetryCount: number;
  vkycRetryDate?: DateTime | string;
  vkycApprovedAt: DateTime | null;
  vkycReferenceNo: string;
  vkycToken: string;
  vkycUrl: string;
  vkycTarget: IOBVkycTargetEnum;
  cifCustomerId: string;
  depositAccountOpeningNo: string;
  lienBlockId: string;
  isgCardCreationAccountNo: string;
  maskedCardNumber: string;
  riskLevel: string;
  fdPaymentSuccessAt: DateTime | null;
  lastFdPaymentSuccessAt: DateTime | null;
  fdRetrycount: number | null;
  pennyDropAtomTxnId: string;
  pennyDropMerchantTxnDate: string;
  aadhaarSuccessAt: DateTime | null;
  applicationReferenceNo: string;
  panValidationError?: Array<{ field: string; message: string }> | null;
  isRefundInitiated: boolean;
  refundInitiatedAt: DateTime | null;
  isRefundSuccess: boolean;
  refundSuccessAt: DateTime | null;
  refundFailureAt: DateTime | null;
  leadDate?: string;
  advisorCode?: string;
  assignedAdvisor?: string;
  organizationCode?: string;
  organizationName?: string;
  currentRelationshipManagerName?: string;
  regionalSalesManagerName?: string;
  channelName?: string;
  merchantType: RazorpayMidSourceEnum | null;
  initialFdAmount: string;
  fdVariation: IobFdVariationEnum | null;
  leadAttributions?: Partial<LeadAttributionType>;
}>;

export default class IobCustomerDetail extends BaseNumberIdModel {
  public static table = 'tbl_iob_customer_details';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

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
  public lastName: string;

  @column.date({
    serialize: (value: DateTime) => {
      return value ? value.toFormat('yyyy-MM-dd') : value;
    },
  })
  public birthDate: DateTime;

  @column()
  public email: string;

  @column()
  public gender: GenderEnum;

  @column()
  public status: IobStatusEnum;

  @column()
  public subStatus: IobSubStatusEnum | null;

  @column()
  public credilioLeadId: number;

  @column()
  public cardIssued: boolean;

  @column.dateTime()
  public cardIssuedDate: DateTime;

  @column()
  public virtualCardActivated: boolean;

  @column()
  public cardActivationDate: Date;

  @column()
  public rejectedDate: DateTime;

  @column()
  public bankApplicationReferenceNo: string;

  @column()
  public meta: Partial<IobCustomerDetailMetaType>;

  @column()
  public maritalStatus: string;

  @column()
  public spouseName: string | null;

  @column()
  public fatherName: string;

  @column()
  public motherName: string;

  @column()
  public religion: string;

  @column()
  public socialStatus: string;

  @column()
  public permanentAddress: AddressType;

  @column()
  public communicationAddress: AddressType;

  @column()
  public nomineeFullName: string;

  @column.date({
    serialize: (value: DateTime) => {
      return value ? value.toISODate() : value;
    },
  })
  public nomineeBirthDate: DateTime;

  @column()
  public relationshipWithNominee: string;

  @column()
  public nomineeAddress: AddressType & { fullAddress: string };

  @column()
  public nameOnCard: string;

  @column()
  public employmentType: IobEmploymentTypeEnum;

  @column()
  public sourceOfIncome: string;

  @column()
  public monthlySalary: number;

  @column()
  public annualIncome: number;

  @column()
  public highestQualification: string;

  @column.dateTime()
  public termsAndConditionDate: DateTime;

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
  public creditCardVariant: SecuredCreditCardVariantEnum;

  @column()
  public creditCardUtilization: number;

  @column()
  public isPurged: boolean;

  @column()
  public cardClosed: boolean;

  @column.dateTime()
  public cardClosedDate: DateTime | null;

  @column()
  public cardCreationAccountNo: string;

  @afterUpdate()
  public static async syncStatusToNovio(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    try {
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        status: iobCustomerDetail.status,
        subStatus: iobCustomerDetail.subStatus,
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.IOB_NOVIO_SYNC_STATUS,
        status: 'error',
        error: { message: error instanceof Error ? error.message : String(error) },
        attributes: { customerId: iobCustomerDetail.customerId },
      });
    }
  }

  @computed({ serializeAs: 'first_name' })
  public get firstName(): string | null {
    const firstName = this.fullName?.split(' ')?.shift();
    return firstName || null;
  }

  @computed({ serializeAs: 'middle_name' })
  public get middleName(): string | null {
    const fullNameSplit = this.fullName?.split(' ');
    return fullNameSplit?.length > 2 ? fullNameSplit?.slice(1, -1)?.join(' ') : null;
  }

  @computed({ serializeAs: 'card_name' })
  public get cardName(): string {
    const fdAmount = this.meta?.fdAmount;
    if (!fdAmount) {
      return '';
    }

    return fdAmount >= 25000 ? 'IOB novio Select Credit Card' : 'IOB novio Platinum Credit Card';
  }

  @computed({ serializeAs: 'credit_limit' })
  public get creditLimit(): number {
    return (this.meta?.fdAmount || 0) * 0.9;
  }

  @computed({ serializeAs: 'customer_type' })
  public get customerType(): CustomerTypeEnum | undefined {
    return this.meta?.customerType;
  }
}
