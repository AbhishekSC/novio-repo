import Base from '../Base';
import Validator from './Validator';

export type GenerateAuthCodeRequestDataType = {
  clientId: string;
  username: string;
  password: string;
};

type GenerateAuthCodeApiRequestDataType = {
  clientId: string;
  username: string;
  password: string;
};

type GenerateAuthCodeApiResponseType = {
  authorizationCode: string;
};

export type GenerateAuthCodeResponseType = {
  authorizationCode: string;
};

export default class GenerateAuthCode extends Base<
  GenerateAuthCodeRequestDataType,
  GenerateAuthCodeApiRequestDataType,
  GenerateAuthCodeApiResponseType,
  GenerateAuthCodeResponseType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof GenerateAuthCodeRequestDataType, keyof GenerateAuthCodeApiRequestDataType> {
    return {
      clientId: 'clientId',
      username: 'username',
      password: 'password',
    };
  }

  public responseKeyMap(): Record<keyof GenerateAuthCodeApiResponseType, keyof GenerateAuthCodeResponseType> {
    return {
      authorizationCode: 'authorizationCode',
    };
  }

  public get serviceEndpoint(): string {
    return 'oauth2/verify';
  }

  public get isSignatureRequired(): boolean {
    return false;
  }

  public get isCreatedAtClientRequired(): boolean {
    return false;
  }
}
