import Base, { ApiRequestDataDefault } from '../Base';
import { YesBankCardEventEnum } from '../contract/enums';

export type FetchCreditCardAccountDetailsRequestDataType = {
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
type FetchCreditCardAccountDetailsApiRequestDataType = {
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
export type FetchCreditCardAccountDetailsResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
  payload: string;
};

type FetchCreditCardAccountDetailsApiResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
  payload: string;
};

export default class FetchCreditCardAccountDetails extends Base<
  FetchCreditCardAccountDetailsRequestDataType,
  FetchCreditCardAccountDetailsApiRequestDataType,
  FetchCreditCardAccountDetailsResponseDataType,
  FetchCreditCardAccountDetailsApiResponseDataType
> {
  constructor() {
    super();
  }

  public get defaultRequestData(): ApiRequestDataDefault<FetchCreditCardAccountDetailsRequestDataType> {
    return {
      actionName: YesBankCardEventEnum.FETCH_CC_ACCT_DETAILS,
      userVerificationMode: this.userVerificationMode,
      partnerKey: this.partnerKey,
    };
  }

  public requestKeyMap(): Record<
    keyof FetchCreditCardAccountDetailsRequestDataType,
    keyof FetchCreditCardAccountDetailsApiRequestDataType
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
    keyof FetchCreditCardAccountDetailsResponseDataType,
    keyof FetchCreditCardAccountDetailsApiResponseDataType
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
