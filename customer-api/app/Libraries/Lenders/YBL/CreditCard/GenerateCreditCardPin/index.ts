import Base, { ApiRequestDataDefault } from '../Base';
import { YesBankCardEventEnum } from '../contract/enums';
import Validator from './Validator';

export type GenerateCreditCardPinRequestDataType = {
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
type GenerateCreditCardPinApiRequestDataType = {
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
export type GenerateCreditCardPinResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
};

type GenerateCreditCardPinApiResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
};

export default class GenerateCreditCardPin extends Base<
  GenerateCreditCardPinRequestDataType,
  GenerateCreditCardPinApiRequestDataType,
  GenerateCreditCardPinResponseDataType,
  GenerateCreditCardPinApiResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get defaultRequestData(): ApiRequestDataDefault<GenerateCreditCardPinRequestDataType> {
    return {
      actionName: YesBankCardEventEnum.GENERATE_CC_PIN,
      userVerificationMode: this.userVerificationMode,
      partnerKey: this.partnerKey,
    };
  }

  public requestKeyMap(): Record<
    keyof GenerateCreditCardPinRequestDataType,
    keyof GenerateCreditCardPinApiRequestDataType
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
    keyof GenerateCreditCardPinResponseDataType,
    keyof GenerateCreditCardPinApiResponseDataType
  > {
    return {
      partnerReferenceNumber: 'partnerReferenceNumber',
      status: 'status',
      responseCode: 'responseCode',
      responseMessage: 'responseMessage',
    };
  }
}
