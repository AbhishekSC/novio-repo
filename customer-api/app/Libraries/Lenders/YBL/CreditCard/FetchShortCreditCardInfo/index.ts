import Base, { ApiRequestDataDefault } from '../Base';
import { YesBankCardEventEnum } from '../contract/enums';
import Validator from './Validator';

export type FetchShortCreditCardInfoRequestedDataType = {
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
};

type FetchShortCreditCardInfoApiRequestedDataType = {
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
};

export type FetchShortCreditCardInfoResponseDataType = {
  status: string;
  partnerReferenceNumber: string;
  responseCode: string;
  responseMessage: string;
  payload: string;
};

type FetchShortCreditCardInfoApiResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
  payload: string;
};

export default class FetchShortCreditCardInfo extends Base<
  FetchShortCreditCardInfoRequestedDataType,
  FetchShortCreditCardInfoApiRequestedDataType,
  FetchShortCreditCardInfoResponseDataType,
  FetchShortCreditCardInfoApiResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get defaultRequestData(): ApiRequestDataDefault<FetchShortCreditCardInfoRequestedDataType> {
    return {
      partnerReferenceNumber: this.partnerReferenceNumber,
      actionName: YesBankCardEventEnum.FETCH_SHORT_CC_INFO,
      userVerificationMode: this.userVerificationMode,
      partnerKey: this.partnerKey,
    };
  }

  public requestKeyMap(): Record<
    keyof FetchShortCreditCardInfoRequestedDataType,
    keyof FetchShortCreditCardInfoApiRequestedDataType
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
    };
  }

  public responseKeyMap(): Record<
    keyof FetchShortCreditCardInfoResponseDataType,
    keyof FetchShortCreditCardInfoApiResponseDataType
  > {
    return {
      partnerReferenceNumber: 'partnerReferenceNumber',
      status: 'status',
      responseCode: 'responseCode',
      responseMessage: 'responseMessage',
      payload: 'payload',
    };
  }
}
