import Base, { ApiRequestDataDefault } from '../Base';
import Validator from './Validator';
import { YesBankCardEventEnum } from '../contract/enums';

export type FetchMaskedCreditCardRequestDataType = {
  partnerReferenceNumber: string;
  actionName: string;
  partnerKey: string;
  mobileNumber: number;
  userVerificationMode: string;
  userVerificationToken: string;
  consentId: string;
  customerKey: string;
  accountKey: string;
};

type FetchMaskedCreditCardApiRequestDataType = {
  partnerReferenceNumber: string;
  actionName: string;
  partnerKey: string;
  p1: number;
  p2: string;
  p3: string;
  p4: string;
  p5: string;
  p6: string;
};

export type FetchMaskedCreditCardResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  partnerReferenceNumber: string;
  payload: string; // This is encrypted; decryption is handled on the client side
};

type FetchMaskedCreditCardApiResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  partnerReferenceNumber: string;
  payload: string; // Decrypted response data will have more fields as defined in the documentation
};

export default class FetchMaskedCreditCard extends Base<
  FetchMaskedCreditCardRequestDataType,
  FetchMaskedCreditCardApiRequestDataType,
  FetchMaskedCreditCardResponseDataType,
  FetchMaskedCreditCardApiResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get defaultRequestData(): ApiRequestDataDefault<FetchMaskedCreditCardRequestDataType> {
    return {
      actionName: YesBankCardEventEnum.FETCH_MASKED_CC,
      userVerificationMode: this.userVerificationMode,
      partnerKey: this.partnerKey,
    };
  }

  public requestKeyMap(): Record<
    keyof FetchMaskedCreditCardRequestDataType,
    keyof FetchMaskedCreditCardApiRequestDataType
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
    };
  }

  public responseKeyMap(): Record<
    keyof FetchMaskedCreditCardResponseDataType,
    keyof FetchMaskedCreditCardApiResponseDataType
  > {
    return {
      status: 'status',
      responseCode: 'responseCode',
      responseMessage: 'responseMessage',
      partnerReferenceNumber: 'partnerReferenceNumber',
      payload: 'payload',
    };
  }
}
