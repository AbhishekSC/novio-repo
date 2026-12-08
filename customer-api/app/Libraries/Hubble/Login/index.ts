import Base from '../Base';
import Validator from './Validator';

export type LoginRequestDataType = {
  clientId: string;
  clientSecret: string;
};

type LoginApiRequestDataType = {
  clientId: string;
  clientSecret: string;
};

type LoginApiResponseType = {
  token: string;
  expiresInSecs: number;
};

export type LoginResponseType = {
  token: string;
  expiresInSecs: number;
};

export default class Login extends Base<
  LoginRequestDataType,
  LoginApiRequestDataType,
  LoginApiResponseType,
  LoginResponseType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof LoginRequestDataType, keyof LoginApiRequestDataType> {
    return {
      clientId: 'clientId',
      clientSecret: 'clientSecret',
    };
  }

  public responseKeyMap(): Record<keyof LoginApiResponseType, keyof LoginResponseType> {
    return {
      token: 'token',
      expiresInSecs: 'expiresInSecs',
    };
  }

  public get serviceEndpoint(): string {
    return 'v1/partners/auth/login';
  }
}
