import Base from '../Base';
import Validator from './Validator';

export type GenerateAuthTokenRequestDataType = {
  mobile: string;
};

type GenerateAuthTokenApiRequestDataType = {
  mobile: string;
};

type GenerateAuthTokenApiResponseType = {
  decrypted: string;
  sessionId: string;
  partner_code: string;
  authcode: string;
};

export type GenerateAuthTokenResponseType = {
  token: string;
  sessionId: string;
  partnerCode: string;
  decrypted: string;
};

export default class GenerateAuthToken extends Base<
  GenerateAuthTokenRequestDataType,
  GenerateAuthTokenApiRequestDataType,
  GenerateAuthTokenApiResponseType,
  GenerateAuthTokenResponseType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof GenerateAuthTokenRequestDataType, keyof GenerateAuthTokenApiRequestDataType> {
    return {
      mobile: 'mobile',
    };
  }

  public responseKeyMap(): Record<keyof GenerateAuthTokenApiResponseType, keyof GenerateAuthTokenResponseType> {
    return {
      authcode: 'token',
      sessionId: 'sessionId',
      partner_code: 'partnerCode',
      decrypted: 'decrypted',
    };
  }

  public get serviceEndpoint(): string {
    return 'authcode-generate';
  }

  public get isEncryptionRequired(): boolean {
    return true;
  }
}
