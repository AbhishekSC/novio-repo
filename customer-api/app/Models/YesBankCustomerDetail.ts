import { afterCreate, BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import Customer from './Customer';
import { YesBankCreditCardSubStatusEnum, YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import Env from '@ioc:Adonis/Core/Env';
import { LeadAttributionType } from 'Contracts/types/Customer';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';

export type YesBankCustomerDetailsMetaType = {
  // Credilio Lead Details
  leadDate?: string;
  advisorCode?: string;
  assignedAdvisor?: string;
  organizationCode?: string;
  organizationName?: string;
  currentRelationshipManagerName?: string;
  regionalSalesManagerName?: string;
  channelName?: string;
  submitDate?: string;
  cardIssuedDate?: string;
  leadAttributions?: Partial<LeadAttributionType>;
  cardName?: string | null;
};

export default class YesBankCustomerDetail extends BaseNumberIdModel {
  public static table = 'tbl_yes_bank_customer_details';

  @column()
  public credilioLeadId: number;

  @column()
  public mobile: number;

  @column()
  public customerId: number;

  @column()
  public applicationReferenceNumber: number;

  @column()
  public rupayCardApplicationReferenceNumber: number;

  @column()
  public productCode: string;

  @column()
  public isConsentVerified: boolean;

  @column()
  public isRupayCardConsentVerified: boolean;

  @column.dateTime()
  public consentDate: DateTime;

  @column.dateTime()
  public rupayCardConsentDate: DateTime;

  @column()
  public isCardActivated: boolean;

  @column()
  public isRupayCardActivated: boolean;

  @column.dateTime()
  public cardActivationDate: DateTime;

  @column.dateTime()
  public rupayCardActivationDate: DateTime;

  @column()
  public consentId: string;

  @column()
  public rupayCardConsentId: string;

  @column()
  public customerKey: string;

  @column()
  public rupayCardCustomerKey: string;

  @column()
  public accountKey: string;

  @column()
  public rupayCardAccountKey: string;

  @column()
  public resumeLink: string | null;

  @column()
  public isCardIssued: boolean;

  @column()
  public isRupayCardIssued: boolean;

  @column()
  public cardIssuedDate: DateTime;

  @column()
  public rupayCardIssuedDate: DateTime;

  @column.dateTime()
  public rejectionDate: DateTime | null;

  @column()
  public status: YesCustomerStatusEnum;

  @column()
  public subStatus: YesBankCreditCardSubStatusEnum;

  @column()
  public termsAndCondition: boolean;

  @column()
  public termsAndConditionDate: DateTime;

  @column()
  public source: string;

  @column()
  public meta: YesBankCustomerDetailsMetaType;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @column()
  public gclId: string | null;

  @column()
  public creditCardVariant: SecuredCreditCardVariantEnum;

  @afterCreate()
  public static async setResumeLink(yesBankDetails: YesBankCustomerDetail): Promise<void> {
    const baseUrl = Env.get('CREDILIO_CUSTOMER_BASE_URL');
    yesBankDetails.resumeLink = `${baseUrl}/v2/credit-card/resume-journey/?lid=${yesBankDetails.credilioLeadId}&target=WEBVIEW`;
    await yesBankDetails.save();
  }
}
