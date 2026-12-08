import { CredilioApiResponseType } from 'App/Libraries/CredilioApi/contracts/types/core';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { PaymentStatusResponseEnum, IOBVKycStatusEnum, CustomerTypeEnum } from 'Contracts/enums/Iob';
import { RazorpayFailureDetailsType } from 'Contracts/enums/Razorpay';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { NovioTrackingDataType } from './NovioTracking';

export type PanDetailsResponseType = {
  pan: string | null;
  birthDate: string | null;
  fullName: string | null;
  isPanVerified: boolean;
  errors: Record<string, string[]> | null;
};

export type EmailDetailsResponseType = {
  email: string | null;
};

export type PersonalInformationResponseType = {
  email: string | null;
  maritalStatus: string | null;
  spouseName: string | null;
  gender: string | null;
  customerType?: CustomerTypeEnum;
};

export type EmploymentDetailsResponseType = {
  employmentType: string | null;
  monthlySalary: number | null;
  annualIncome: number | null;
};

export type AdditionalInformationResponseType = {
  fatherName: string | null;
  motherName: string | null;
  highestQualification: string | null;
  customerType?: CustomerTypeEnum;
};

export type ReligionResponseType = {
  religion: string | null;
};

export type SocialStatusResponseType = {
  socialStatus: string | null;
};

export type AddressType = Partial<{
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
}>;

export type AddressDetailsResponseType = {
  permanentAddress: AddressType | null;
  communicationAddress: AddressType | null;
  customerType?: CustomerTypeEnum;
};

export type CustomerSummaryResponseType = {
  fatherName: string | null;
  email: string | null;
  employmentType: string | null;
  monthlySalary: number | null;
  annualIncome: number | null;
  permanentAddress: AddressType | null;
  communicationAddress: AddressType | null;
};

export type NomineeDetailsResponseType = {
  nomineeFullName: string | null;
  nomineeBirthDate: string | null;
  relationshipWithNominee: string | null;
  nomineeAddress: AddressType | null;
};

export type NameOnCardResponseType = {
  nameOnCard: string | null;
};

export type RazorpayOrderResponseType = {
  orderId: string;
  amount: number;
  currency: string;
  name: string;
  mobile: number;
  email: string;
  razorpayKeyId: string;
};

export type PaymentResponseType = {
  status: PaymentStatusResponseEnum;
  transactionId: number;
  screen: CustomerScreenEnum | null;
  failureDetails?: RazorpayFailureDetailsType;
  isTpvEnabled: boolean;
  isUpiEnabled: boolean;
  isUpiIntentEnabled: boolean;
};

export type IobLenderMasterDataType = {
  name: string;
  value: string;
};

export type IobPincodeMasterDataType = {
  pincode: string;
  description: string;
  city: string;
  state: string;
  shortState: string;
  iobCityCode: string;
  iobStateCode: string;
};

export type IobPincodeDataResponseType = {
  city: string;
  description: string;
  state: string;
};

export type IobLeadRequestType = {
  mobile: number;
  pan: string;
  pincode?: number;
  fullName: string;
  lastName: string;
  code?: string;
  status?: string;
  subStatus: string;
  referrer?: string;
  utmSource?: string;
  utmCampaign?: string;
  utmMeta?: Record<string, unknown>;
  organizationCode?: string;
  creditCardVariant: string;
};

export type IobLeadUpdateRequestType = {
  current: string;
  subStatus?: string | null;
  bankApplicationReferenceNo?: string;
  cardIssuedDate?: string;
  pan?: string;
  fullName?: string;
  lastName?: string;
  creditCardVariant?: string;
};

export type IobLeadResponseType = CredilioApiResponseType<
  {
    leadId?: number;
    mobile?: string;
    message?: string;
    sourceType?: CustomerLeadSourceTypeEnum;
    organizationName?: string;
    channelName?: string;
  } & NovioTrackingDataType
>;

export type IobWebhookEventDataType = {
  customerId?: string;
  type?: string;
  message?: string;
  status?: string;
  code?: string;
  billDetails?: IobWebhookBillDetailDataType;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};

export type IobWebhookBillDetailDataType = {
  usagePercent?: number;
  status?: string;
  repaymentPercentage?: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};

export type IobWebhookEventType = {
  data: IobWebhookEventDataType;
  name: string;
  event_id: number;
  created_at: string;
};

export type IobWebhookContextType = {
  module: string;
  attributes: {
    customerId?: string;
    journeyType?: string;
  };
};

export type IobDecryptedWebhookDataType = {
  event: IobWebhookEventType;
  context: IobWebhookContextType;
};

export type IobWebhookEventAttributeType = Record<string, unknown>;

export type IobEncryptedWebhookBodyType = {
  data: string;
  key: string;
};

export type IOBVKycAgentWorkingHour = {
  key: string;
  value: string;
};

export type IOBVKycAgentScheduleSlot = {
  dateTime: string | null;
  epoch: number | null;
  value: string;
};

export type IOBVKycAgentSchedule = {
  workingHours: string;
  startHour: number;
  endHour: number;
  slots: IOBVKycAgentScheduleSlot[];
};

type IOBVKycAgentAvailabilityType = {
  title?: string;
  subTitle?: string;
  workingHours?: IOBVKycAgentWorkingHour[];
  slots?: IOBVKycAgentScheduleSlot[];
};

export type IOBVkycStatusResponseType = {
  status: IOBVKycStatusEnum;
  reason?: string;
  IobAgentAvailability?: IOBVKycAgentAvailabilityType;
};
