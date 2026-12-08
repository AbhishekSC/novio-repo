import Base from '../Base';
import Validator from './Validator';
import Utils from 'App/Utils/Utils';

export type GenerateTokenRequestDataType = {
  email: string;
  merchantId: string;
  merchantChannelId: string;
  subMerchantId: string;
  mccCode: string;
  uniqueCustomerId: string;
  timestamp: string;
  mobile: string;
  uniqueTransactionId: string;
  merchantChecksum: string;
};

export type GenerateTokenApiRequestDataType = {
  emailId: string;
  merchId: string;
  merchChanId: string;
  submerchantid: string;
  mcccode: string;
  unqCustId: string;
  timestamp: string;
  mobilenumber: string;
  unqTxnId: string;
  merchChecksum: string;
};

type GenerateTokenApiResponseDataType = {
  code: string;
  result: string;
  data: { merchantauthtoken: string; checkSum: string };
};

export type GenerateTokenResponseDataType = {
  code: string;
  result: string;
  data: {
    merchantauthtoken: string;
    merchantChecksum: string;
    timestamp: string;
    uniqueTransactionId: string;
    merchantChannelId: string;
    subMerchantId: string;
    merchantMccCode: string;
    merchantId: string;
  };
};

export default class GenerateTokenService extends Base<
  GenerateTokenRequestDataType,
  GenerateTokenApiRequestDataType,
  GenerateTokenApiResponseDataType,
  GenerateTokenResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof GenerateTokenRequestDataType, keyof GenerateTokenApiRequestDataType> {
    return {
      email: 'emailId',
      merchantId: 'merchId',
      merchantChannelId: 'merchChanId',
      subMerchantId: 'submerchantid',
      mccCode: 'mcccode',
      uniqueCustomerId: 'unqCustId',
      timestamp: 'timestamp',
      mobile: 'mobilenumber',
      uniqueTransactionId: 'unqTxnId',
      merchantChecksum: 'merchChecksum',
    };
  }

  public responseKeyMap(): Record<keyof GenerateTokenApiResponseDataType, keyof GenerateTokenResponseDataType> {
    return {
      code: 'code',
      result: 'result',
      data: 'data',
    };
  }

  public get serviceEndpoint(): string {
    return Utils.isProduction() ? '/sdk/servertoken' : '/sdk/servertoken';
  }
}
