import { column, beforeCreate, computed, beforeSave, hasOne, HasOne, hasMany, HasMany } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import {
  AppsFlyerCustomerTypeEnum,
  CreditCardJourneyTypeEnum,
  CustomerDetailsCaptureTypeEnum,
  CustomerEmploymentTypeEnum,
  CustomerOnboardingJourneyTypeEnum,
  CustomerStatusEnum,
  PanVerificationSourceEnum,
  SecuredCardVariationEnum,
  SingularCustomerTypeEnum,
} from 'Contracts/enums/Customer';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import Mobile from './Mobile';
import { BureauRatingEnum, BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import Utils from 'App/Utils/Utils';
import { CustomerType } from 'App/Services/AdminReportDownloadLogService';
import BureauReport from 'App/Models/BureauReport';
import CustomerCreditCard from 'App/Models/CustomerCreditCard';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { BureauProviderEnum, BureauSourceEnum, OnboardingCustomerBureauTypeEnum } from 'Contracts/enums/Core';
import CustomerSbmSummary from './CustomerSbmSummary';
import CustomerSbmTransactionLedger from './CustomerSbmTransactionLedger';
import { UserCategoryEnum, OnboardingLenderDeeplinkAssignmentEnum } from 'Contracts/enums/ScreenView';
import { RewardsEligibleStatusEnum } from 'Contracts/enums/Rewards';
import DcbCustomerDetail from './DcbCustomerDetail';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';
import { UpiStatusEnum } from 'Contracts/enums/OliveUpi';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import YesBankCustomerDetail from './YesBankCustomerDetail';
import CustomerDcbSummary from './CustomerDcbSummary';
import OliveUpiWebhookLog from './OliveUpiWebhookLog';
import IobCustomerDetailsNovio from './IobCustomerDetailsNovio';
import { UtmType } from 'Contracts/types/Customer';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

export type CustomerMetaType = {
  bureauScore?: number | null;
  bureauRating?: BureauRatingEnum;
  customerType?: CustomerType;
  fetchBureauFromCredilio?: boolean;
  isBureauMaskedMobile?: boolean;
  onboardingCustomerSource?: BureauSourceEnum;
  onboardingCustomerBureauType?: OnboardingCustomerBureauTypeEnum;
  fixeraUserId?: string;
  bureauProvider?: BureauProviderEnum;
  webDeviceId?: string;
  sbmSingularCustomerType?: SingularCustomerTypeEnum;
  sbmAppsFlyerCustomerType?: AppsFlyerCustomerTypeEnum;
  rewardsEligibilityStatus?: RewardsEligibleStatusEnum;
  onboardingJourneyType?: CustomerOnboardingJourneyTypeEnum | string;
  userCategory?: UserCategoryEnum;
  showYesNovio?: boolean;
  sourceType?: string;
  utm?: Partial<UtmType>;
  attributionSource?: AttributionSourceEnum;
  showUpi?: 'true' | 'false';
  showOnArrival?: 'true' | 'false';
  showReferEarn?: 'true' | 'false';
  isBureauPullSuccessful?: boolean;
  isEligibleForYesNovio?: boolean;
  isEligibleForSbmNovio?: boolean;
  bureauFetchInitiatedAt?: string;
  isNovioScoreUser?: boolean;
  panVerificationTryCount?: number;
  panVerificationTotalTryCount?: number;
  panLastVerificationTryAt?: string;
  securedCardRemark?: string;
  customerDetailsCaptureType?: CustomerDetailsCaptureTypeEnum | null;
  lenderDeeplink?: Partial<{
    onboardingAssignment: OnboardingLenderDeeplinkAssignmentEnum; // lender value we receive in deeplink
    isReceivedForAssignment: boolean; // if lender is sent for assignment via deeplink
    isReAssignedFromDeepLink: boolean; // if lender is re-assigned via deeplink
    remark: string; // any remark in case lender is assigned/re-assigned/not assigned via deeplink
    appliedLenderViaUnification: CreditCardJourneyTypeEnum; // lender that the user applied for via UNIFICATION journey
  }>;
  isDiscoveryJourney?: boolean;
  isEligibleForNovioCardsSection?: boolean;
  referEarn?: Partial<{
    deeplink: string;
  }>;
  upiBlockedDate?: string;
  upiUnBlockerDate?: string;
  paymentGateway?: PaymentGatewayEnum;
  cardUpiRegistrationPopupShownAt?: string;
  cardUpiRegistrationPopupShownCount?: number;
};

export default class Customer extends BaseNumberIdModel {
  public static table = 'tbl_customers';

  @column()
  public code: string;

  @column()
  public status: CustomerStatusEnum;

  @column()
  public salutation: string;

  @column()
  public fullName: string;

  @column()
  public lastName: string | null;

  @column()
  public fatherName: string;

  @column()
  public gender: GenderEnum;

  @column()
  public email: string;

  @column()
  public pan: string;

  @column()
  public pincode: number;

  @column()
  public employmentType: CustomerEmploymentTypeEnum;

  @column.date({
    serialize: (value: DateTime) => {
      return value ? value.toFormat('yyyy-MM-dd') : value;
    },
  })
  public birthDate: DateTime;

  @column()
  public companyName: string;

  @column()
  public primaryBankId: string;

  @column()
  public secondaryBankId: string;

  @column()
  public annualIncome: number;

  @column()
  public netMonthlySalary: number;

  @column()
  public officeEmail: string;

  @column()
  public highestEducation: string;

  @column()
  public indianNationality: boolean;

  @column()
  public typeOfIndustry: string;

  @column()
  public isTermsAccepted: boolean;

  @column()
  public utmOrgCode: string;

  @column()
  public sbmEmail: string;

  @column()
  public sbmMobile: number;

  @column()
  public meta: CustomerMetaType;

  @column.dateTime()
  public registrationStartDate: DateTime;

  @column.dateTime()
  public panVerifiedDate: DateTime;

  @column.dateTime()
  public suspendedDate: DateTime;

  @column.dateTime()
  public lastPopupDate: DateTime;

  @column()
  public showSbm: boolean;

  @column()
  public showDcb: boolean;

  @column()
  public showIob: boolean;

  @column()
  public isBureauReportPdfGenerated: boolean;

  @column()
  public showYesBank: boolean;

  @column()
  public credilioCustomerId: number;

  @column()
  public rblNovioLeadStatus: string;

  @column()
  public referrer: string;

  @column()
  public utmSource: string;

  @column()
  public utmCampaign: string;

  @column()
  public oliveUpiVpa: string;

  @column()
  public novioScoreReturningCount: number;

  @column.dateTime()
  public firstNovioScoreInteractionAt: DateTime;

  @column()
  public securedCardVariation: SecuredCardVariationEnum | null;

  @column()
  public bureauReportType: BureauReportTypeEnum;

  @column()
  public referralCode?: string;

  @column()
  public referrerCode?: string | null;

  @column()
  public isUpiActive: boolean;

  @column.dateTime()
  public upiRegisterAt: DateTime | null;

  @column()
  public upiStatus: UpiStatusEnum | null;

  @column()
  public panVerificationSource: PanVerificationSourceEnum | null;

  @column()
  public creditCardJourneyType: CreditCardJourneyTypeEnum;

  @column()
  public isVisaCustomer: boolean;

  @column()
  public isVisaRupayMigrationDone: boolean;

  @column()
  public hasOutstandingPayment: boolean;

  @column()
  public sbmVersion: SbmVersionEnum | null;

  @column()
  public isNovioCreditCardOnUpi: boolean;

  @hasOne(() => Mobile)
  public mobile: HasOne<typeof Mobile>;

  @hasOne(() => BureauReport)
  public bureauReport: HasOne<typeof BureauReport>;

  @hasMany(() => CustomerCreditCard)
  public customerCreditCards: HasMany<typeof CustomerCreditCard>;

  @hasMany(() => CustomerValuePack)
  public customerValuePacks: HasMany<typeof CustomerValuePack>;

  @hasOne(() => SbmCustomerDetail)
  public customerSbmLeadDetails: HasOne<typeof SbmCustomerDetail>;

  @hasOne(() => DcbCustomerDetail)
  public customerDcbLeadDetails: HasOne<typeof DcbCustomerDetail>;

  @hasOne(() => YesBankCustomerDetail)
  public customerYesBankLeadDetails: HasOne<typeof YesBankCustomerDetail>;

  @hasOne(() => IobCustomerDetailsNovio)
  public customerIobNovioLeadDetails: HasOne<typeof IobCustomerDetailsNovio>;

  @hasOne(() => CustomerSbmSummary)
  public customerSbmSummary: HasOne<typeof CustomerSbmSummary>;

  @hasMany(() => CustomerSbmTransactionLedger)
  public customerSbmTransactionLedgers: HasMany<typeof CustomerSbmTransactionLedger>;

  @hasOne(() => CustomerDcbSummary)
  public customerDcbSummary: HasOne<typeof CustomerDcbSummary>;

  @hasMany(() => OliveUpiWebhookLog)
  public oliveUpiWebhookLogs: HasMany<typeof OliveUpiWebhookLog>;

  @beforeCreate()
  public static async generateCode(model: Customer): Promise<void> {
    if (!model.code) {
      const prefix = 'N';
      model.code = `${prefix}${Utils.numberNanoId(9)}`;
      const checkCode = await Customer.findOneBy({ code: model.code });
      if (checkCode) {
        model.code = `${prefix}${Utils.numberNanoId(9)}`;
        const checkCodeTwo = await Customer.findOneBy({ code: model.code });
        if (checkCodeTwo) {
          model.code = `${prefix}${Utils.numberNanoId(9)}`;
        }
      }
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

  @computed({ serializeAs: 'name_on_credit_card' })
  public get nameOnCreditCard(): string | null {
    const cardName = [this.firstName, this.lastName]?.join(' ')?.trim();
    return cardName?.length <= 19 ? cardName : null;
  }

  public set nameOnCreditCard(nameOnCreditCard: string | null) {
    this.nameOnCreditCard = nameOnCreditCard;
  }

  @beforeSave()
  public static async setSalutation(customer: Customer): Promise<void> {
    if (customer.gender) {
      customer.salutation = (customer.gender as string) === 'NA' ? 'NA' : customer.isFemale() ? 'MS' : 'MR';
    }
  }

  public isSalaried(): boolean {
    return this.employmentType === CustomerEmploymentTypeEnum.SALARIED;
  }

  public isMale(): boolean {
    return this.gender === GenderEnum.MALE;
  }

  public isFemale(): boolean {
    return this.gender === GenderEnum.FEMALE;
  }

  public get messageName(): string {
    return this.firstName ? (this.firstName?.length <= 2 ? this.fullName : this.firstName) : this.fullName;
  }
}
