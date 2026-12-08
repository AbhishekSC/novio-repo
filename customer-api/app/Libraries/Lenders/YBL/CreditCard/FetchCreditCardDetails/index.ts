import Base, { ApiRequestDataDefault } from '../Base';
import { YesBankCardEventEnum } from '../contract/enums';
import Validator from './Validator';

export type FetchCreditCardDetailsRequestDataType = {
  partnerReferenceNumber: string;
  actionName: string;
  partnerKey: string;
  mobileNumber: number;
  userVerificationMode: string;
  userVerificationToken: string;
  consentId: string;
  customerKey: string;
  accountKey: string;
  lastFourDigits: number;
  mode2Fa: string;
  value2Fa: string;
};

type FetchCreditCardDetailsApiRequestDataType = {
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
  p9: string;
};

export type FetchCreditCardDetailsResponseDataType = {
  status: string;
  partnerReferenceNumber: string;
  responseCode: string;
  responseMessage: string;
  decReferenceNumber: string;
  yppMetadata: string;
};

type FetchCreditCardDetailsApiResponseDataType = {
  status: string;
  partnerReferenceNumber: string;
  responseCode: string;
  responseMessage: string;
  decReferenceNumber: string;
  yppMetadata: string;
};

export default class FetchCreditCardDetails extends Base<
  FetchCreditCardDetailsRequestDataType,
  FetchCreditCardDetailsApiRequestDataType,
  FetchCreditCardDetailsResponseDataType,
  FetchCreditCardDetailsApiResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get defaultRequestData(): ApiRequestDataDefault<FetchCreditCardDetailsRequestDataType> {
    return {
      actionName: YesBankCardEventEnum.FETCH_CC_DETAILS,
      userVerificationMode: this.userVerificationMode,
      partnerKey: this.partnerKey,
    };
  }

  public requestKeyMap(): Record<
    keyof FetchCreditCardDetailsRequestDataType,
    keyof FetchCreditCardDetailsApiRequestDataType
  > {
    return {
      partnerReferenceNumber: 'partnerReferenceNumber',
      actionName: 'actionName',
      partnerKey: 'partnerKey',
      mobileNumber: 'p1',
      userVerificationMode: 'p2',
      userVerificationToken: 'p3',
      consentId: 'p4',
      customerKey: 'p5',
      accountKey: 'p6',
      lastFourDigits: 'p7',
      mode2Fa: 'p8',
      value2Fa: 'p9',
    };
  }

  public responseKeyMap(): Record<
    keyof FetchCreditCardDetailsResponseDataType,
    keyof FetchCreditCardDetailsApiResponseDataType
  > {
    return {
      status: 'status',
      partnerReferenceNumber: 'partnerReferenceNumber',
      responseCode: 'responseCode',
      responseMessage: 'responseMessage',
      decReferenceNumber: 'decReferenceNumber',
      yppMetadata: 'yppMetadata',
    };
  }
}
