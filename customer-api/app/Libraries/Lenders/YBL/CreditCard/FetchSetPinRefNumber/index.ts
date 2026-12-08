import Base, { ApiRequestDataDefault } from '../Base';
import { YesBankCardEventEnum } from '../contract/enums';

export type FetchSetPINRefNumberRequestDataType = {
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
type FetchSetPINRefNumberApiRequestDataType = {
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
export type FetchSetPinRefNumberResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
  decReferenceNumber: string;
  yppMetadata: string;
};

type FetchSetPINRefNumberApiResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
  decReferenceNumber: string;
  yppMetadata: string;
};

export default class FetchSetPinRefNumber extends Base<
  FetchSetPINRefNumberRequestDataType,
  FetchSetPINRefNumberApiRequestDataType,
  FetchSetPinRefNumberResponseDataType,
  FetchSetPINRefNumberApiResponseDataType
> {
  constructor() {
    super();
  }

  public get defaultRequestData(): ApiRequestDataDefault<FetchSetPINRefNumberRequestDataType> {
    return {
      actionName: YesBankCardEventEnum.FETCH_SET_PIN_REF_NUMBER,
      userVerificationMode: this.userVerificationMode,
      partnerKey: this.partnerKey,
    };
  }

  public requestKeyMap(): Record<
    keyof FetchSetPINRefNumberRequestDataType,
    keyof FetchSetPINRefNumberApiRequestDataType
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
    keyof FetchSetPinRefNumberResponseDataType,
    keyof FetchSetPINRefNumberApiResponseDataType
  > {
    return {
      partnerReferenceNumber: 'partnerReferenceNumber',
      status: 'status',
      responseCode: 'responseCode',
      responseMessage: 'responseMessage',
      decReferenceNumber: 'decReferenceNumber',
      yppMetadata: 'yppMetadata',
    };
  }
}
