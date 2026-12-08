import Base, { ApiRequestDataDefault } from '../Base';
import Validator from './Validator';
import { YesBankCardEventEnum } from '../contract/enums';

export type CreditCardConsentRegistrationRequestDataType = {
  partnerReferenceNumber: string;
  actionName: string;
  partnerKey: string;
  mobileNumber: number;
  userVerificationMode: string;
  userVerificationToken: string;
  consentType: string;
  consentPurpose: string;
  onboardingChannel: string;
  applicationReferenceNumber: number;
  productCode: string;
};

type CreditCardConsentRegistrationApiRequestDataType = {
  partnerReferenceNumber: string;
  actionName: string;
  partnerKey: string;
  p1: number;
  p2: string;
  p3: string;
  p4: string;
  p5: string;
  p6: string;
  p7: number;
  p8: string;
};

export type CreditCardConsentRegistrationResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  consentId: string;
  accountKey: string;
  partnerReferenceNumber: string;
  customerKey: string;
};

type CreditCardConsentRegistrationApiResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  consentId: string;
  accountKey: string;
  partnerReferenceNumber: string;
  customerKey: string;
};

export default class CreditCardConsentRegistration extends Base<
  CreditCardConsentRegistrationRequestDataType,
  CreditCardConsentRegistrationApiRequestDataType,
  CreditCardConsentRegistrationResponseDataType,
  CreditCardConsentRegistrationApiResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get defaultRequestData(): ApiRequestDataDefault<CreditCardConsentRegistrationRequestDataType> {
    return {
      actionName: YesBankCardEventEnum.REGISTER_CC_CUSTOMER_CONSENT,
      userVerificationMode: this.userVerificationMode,
      onboardingChannel: 'APS',
      consentType: 'TPT_APP_ACCESS',
      consentPurpose: 'BANKING_SERVICES',
      partnerKey: this.partnerKey,
    };
  }

  public requestKeyMap(): Record<
    keyof CreditCardConsentRegistrationRequestDataType,
    keyof CreditCardConsentRegistrationApiRequestDataType
  > {
    return {
      partnerReferenceNumber: 'partnerReferenceNumber',
      actionName: 'actionName',
      partnerKey: 'partnerKey',
      mobileNumber: 'p1',
      userVerificationMode: 'p2',
      userVerificationToken: 'p3',
      consentType: 'p4',
      consentPurpose: 'p5',
      onboardingChannel: 'p6',
      applicationReferenceNumber: 'p7',
      productCode: 'p8',
    };
  }

  public responseKeyMap(): Record<
    keyof CreditCardConsentRegistrationResponseDataType,
    keyof CreditCardConsentRegistrationApiResponseDataType
  > {
    return {
      status: 'status',
      responseCode: 'responseCode',
      responseMessage: 'responseMessage',
      consentId: 'consentId',
      accountKey: 'accountKey',
      partnerReferenceNumber: 'partnerReferenceNumber',
      customerKey: 'customerKey',
    };
  }
}
