import { CredilioApiResponseType } from 'App/Libraries/CredilioApi/contracts/types/core';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { NovioTrackingDataType } from 'Contracts/types/NovioTracking';

export type DcbSpenseConfig = {
  dcbKeyId: string;
  dcbSecret: string;
  dcbS2sSecret: string;
  dcbWebhookDecryptionKey: string;
  dcbS2sAesKey: string;
};

export type DcbLeadResponseType = CredilioApiResponseType<
  {
    leadId?: number;
    mobile?: string;
    message?: string;
    sourceType?: CustomerLeadSourceTypeEnum;
    organizationName?: string;
    channelName?: string;
  } & NovioTrackingDataType
>;

export type DcbLeadRequestType = {
  mobile: number;
  pan: string;
  pincode?: number;
  fullName: string;
  lastName: string;
  code?: string;
  employmentType?: CustomerEmploymentTypeEnum;
  netMonthlySalary?: number;
  annualIncome?: number;
  subStatus: string;
  referrer?: string;
  utmSource?: string;
  utmCampaign?: string;
  utmMeta?: Record<string, unknown>;
  organizationCode?: string;
  email: string;
  status?: string;
  creditCardVariant?: SecuredCreditCardVariantEnum;
};
