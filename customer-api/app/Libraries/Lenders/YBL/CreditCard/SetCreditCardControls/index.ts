import Base, { ApiRequestDataDefault } from '../Base';
import { YesBankCardEventEnum } from '../contract/enums';
import Validator from './Validator';

export type SetCreditCardControlsRequestDataType = {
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
  posRestrictFlg?: number;
  posDomSingleTxnLimit?: number;
  posIntlSingleTxn?: number;
  atmRestrictFlg?: number;
  atmDomSingleTxnLimit?: number;
  atmIntlSingleTxnLimit?: number;
  ecomRestrictFlg?: number;
  ecomDomSingleTxnLimit?: number;
  ecomIntlSingleTxnLimit?: number;
  contactlessRestrictFlg?: number;
  contactlessDomSingleTxnLimit?: number;
  contactlessIntlSingleTxnLimit?: number;
  dpRestrictInd?: number;
  dpSinglSpendLmt?: number | null;
};

type SetCreditCardControlsApiRequestDataType = {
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
  p10?: number;
  p11?: number;
  p12?: number;
  p13?: number;
  p14?: number;
  p15?: number;
  p16?: number;
  p17?: number;
  p18?: number;
  p19?: number;
  p20?: number;
  p21?: number;
  p22?: number;
  p23?: number | null;
};

export type SetCreditCardControlsResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
};

type SetCreditCardControlsApiResponseDataType = {
  partnerReferenceNumber: string;
  status: string;
  responseCode: string;
  responseMessage: string;
};

export default class SetCreditCardControls extends Base<
  SetCreditCardControlsRequestDataType,
  SetCreditCardControlsApiRequestDataType,
  SetCreditCardControlsResponseDataType,
  SetCreditCardControlsApiResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get defaultRequestData(): ApiRequestDataDefault<SetCreditCardControlsRequestDataType> {
    return {
      actionName: YesBankCardEventEnum.SET_CC_CONTROLS,
      userVerificationMode: this.userVerificationMode,
      partnerKey: this.partnerKey,
    };
  }

  public requestKeyMap(): Record<
    keyof SetCreditCardControlsRequestDataType,
    keyof SetCreditCardControlsApiRequestDataType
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
      posRestrictFlg: 'p10',
      posDomSingleTxnLimit: 'p11',
      posIntlSingleTxn: 'p12',
      atmRestrictFlg: 'p13',
      atmDomSingleTxnLimit: 'p14',
      atmIntlSingleTxnLimit: 'p15',
      ecomRestrictFlg: 'p16',
      ecomDomSingleTxnLimit: 'p17',
      ecomIntlSingleTxnLimit: 'p18',
      contactlessRestrictFlg: 'p19',
      contactlessDomSingleTxnLimit: 'p20',
      contactlessIntlSingleTxnLimit: 'p21',
      dpRestrictInd: 'p22',
      dpSinglSpendLmt: 'p23',
    };
  }

  public responseKeyMap(): Record<
    keyof SetCreditCardControlsResponseDataType,
    keyof SetCreditCardControlsApiResponseDataType
  > {
    return {
      partnerReferenceNumber: 'partnerReferenceNumber',
      status: 'status',
      responseCode: 'responseCode',
      responseMessage: 'responseMessage',
    };
  }
}
