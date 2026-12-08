import Base, { ApiRequestDataDefault } from '../Base';
import { ActivationFlag, ServiceTypeEnum, YesBankCardEventEnum } from '../contract/enums';
import Validator from './Validator';

export type ActivateCreditCardRequestDataType = {
  partnerReferenceNumber: string;
  actionName: string;
  partnerKey: string;
  mobileNumber: number;
  userVerificationMode: string;
  userVerificationToken: string;
  consentId: string;
  customerKey: string;
  accountKey: string;
  serviceType: ServiceTypeEnum;
  lastFourDigits: number;
  activationFlag: ActivationFlag;
};

type ActivateCreditCardApiRequestDataType = {
  partnerReferenceNumber: string;
  actionName: string;
  partnerKey: string;
  p1: number;
  p2: string;
  p3: string;
  p4: string;
  p5: string;
  p6: string;
  p7: ServiceTypeEnum;
  p8: number;
  p9: ActivationFlag;
};

export type ActivateCreditCardResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  partnerReferenceNumber: string;
  payload: string;
};

type ActivateCreditCardApiResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  partnerReferenceNumber: string;
  payload: string;
};

export default class ActivateCreditCard extends Base<
  ActivateCreditCardRequestDataType,
  ActivateCreditCardApiRequestDataType,
  ActivateCreditCardResponseDataType,
  ActivateCreditCardApiResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get defaultRequestData(): ApiRequestDataDefault<ActivateCreditCardRequestDataType> {
    return {
      actionName: YesBankCardEventEnum.ACTIVATE_CC,
      userVerificationMode: this.userVerificationMode,
      partnerKey: this.partnerKey,
      serviceType: ServiceTypeEnum.S,
      activationFlag: ActivationFlag.N,
    };
  }

  public requestKeyMap(): Record<keyof ActivateCreditCardRequestDataType, keyof ActivateCreditCardApiRequestDataType> {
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
      serviceType: 'p7',
      lastFourDigits: 'p8',
      activationFlag: 'p9',
    };
  }

  public responseKeyMap(): Record<
    keyof ActivateCreditCardResponseDataType,
    keyof ActivateCreditCardApiResponseDataType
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
