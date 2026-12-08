import Base, { ApiRequestDataDefault } from '../Base';
import { YesBankCardEventEnum } from '../contract/enums';
import Validator from './Validator';

export type FetchCreditCardTransactionsRequestDataType = {
  partnerReferenceNumber: string;
  actionName: string;
  partnerKey: string;
  mobileNumber: number;
  userVerificationMode: string;
  userVerificationToken: string;
  consentId: string;
  customerKey: string;
  accountKey: string;
  txnStartDate: string;
  txnEndDate: string;
  startSequenceNumber: number;
};

type FetchCreditCardTransactionsApiRequestDataType = {
  partnerReferenceNumber: string;
  actionName: string;
  partnerKey: string;
  p1: number;
  p2: string;
  p3: string;
  p4: string;
  p5: string;
  p6: string;
  p7: string;
  p8: string;
  p9: number;
};

export type FetchCreditCardTransactionsResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
  payload: string;
};

type FetchCreditCardTransactionsApiResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
  payload: string;
};

export default class FetchCreditCardTransactionsDetails extends Base<
  FetchCreditCardTransactionsRequestDataType,
  FetchCreditCardTransactionsApiRequestDataType,
  FetchCreditCardTransactionsResponseDataType,
  FetchCreditCardTransactionsApiResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get defaultRequestData(): ApiRequestDataDefault<FetchCreditCardTransactionsRequestDataType> {
    return {
      actionName: YesBankCardEventEnum.FETCH_CC_TRANS_DETAILS,
      userVerificationMode: this.userVerificationMode,
      partnerKey: this.partnerKey,
    };
  }

  public requestKeyMap(): Record<
    keyof FetchCreditCardTransactionsRequestDataType,
    keyof FetchCreditCardTransactionsApiRequestDataType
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
      txnStartDate: 'p7',
      txnEndDate: 'p8',
      startSequenceNumber: 'p9',
    };
  }

  public responseKeyMap(): Record<
    keyof FetchCreditCardTransactionsResponseDataType,
    keyof FetchCreditCardTransactionsApiResponseDataType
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
