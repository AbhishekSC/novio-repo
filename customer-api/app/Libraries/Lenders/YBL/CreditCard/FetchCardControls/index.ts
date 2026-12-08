import Base, { ApiRequestDataDefault } from '../Base';
import { YesBankCardEventEnum } from '../contract/enums';
import Validator from './Validator';

export type FetchCreditCardControlsRequestDataTypes = {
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
type FetchCreditCardControlsApiRequestDataTypes = {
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
export type FetchCreditCardControlsResponseDataTypes = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
  payload: string;
};

type FetchCreditCardControlsApiResponseDataTypes = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
  payload: string;
};

export default class FetchCreditCardControls extends Base<
  FetchCreditCardControlsRequestDataTypes,
  FetchCreditCardControlsApiRequestDataTypes,
  FetchCreditCardControlsResponseDataTypes,
  FetchCreditCardControlsApiResponseDataTypes
> {
  constructor() {
    super(Validator);
  }

  public get defaultRequestData(): ApiRequestDataDefault<FetchCreditCardControlsRequestDataTypes> {
    return {
      actionName: YesBankCardEventEnum.FETCH_CC_CONTROL,
      userVerificationMode: this.userVerificationMode,
      partnerKey: this.partnerKey,
    };
  }

  public requestKeyMap(): Record<
    keyof FetchCreditCardControlsRequestDataTypes,
    keyof FetchCreditCardControlsApiRequestDataTypes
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
    keyof FetchCreditCardControlsResponseDataTypes,
    keyof FetchCreditCardControlsApiResponseDataTypes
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
