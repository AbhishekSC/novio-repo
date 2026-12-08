import Base from '../Base';
import Validator from './Validator';

export type GenerateAuthTokenRequestDataType = {
  clientId: string;
  clientSecret: string;
  authorizationCode: string;
};

type GenerateAuthTokenApiRequestDataType = {
  clientId: string;
  clientSecret: string;
  authorizationCode: string;
};

type GenerateAuthTokenApiResponseType = {
  token: string;
};

export type GenerateAuthTokenResponseType = {
  token: string;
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
      clientId: 'clientId',
      clientSecret: 'clientSecret',
      authorizationCode: 'authorizationCode',
    };
  }

  public responseKeyMap(): Record<keyof GenerateAuthTokenApiResponseType, keyof GenerateAuthTokenResponseType> {
    return {
      token: 'token',
    };
  }

  public get serviceEndpoint(): string {
    return 'oauth2/token';
  }

  public get isSignatureRequired(): boolean {
    return false;
  }

  public get isCreatedAtClientRequired(): boolean {
    return false;
  }
}
