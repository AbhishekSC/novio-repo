import Base, { DeepPartial } from '../Base';
import Validator from './Validator';
import { IobTokenStepEnum } from '../../contracts/enum';
import { ISG_TOKEN_SCOPES, ISG_TOKEN_ENDPOINTS } from '../../contracts/constant';

export type LoginRequestDataType = {
  userId: string;
  password: string;
};

type LoginApiRequestDataType = LoginRequestDataType;

export type LoginResponseDataType = {
  result: 'S' | 'F';
  errCode?: string;
  msg: string;
  tokenId?: string;
};

type LoginApiResponseDataType = LoginResponseDataType;

export default class LoginService extends Base<
  LoginRequestDataType,
  LoginApiRequestDataType,
  LoginApiResponseDataType,
  LoginResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'loginCBSUser';
  }

  public get apiRequestName(): string {
    return 'isgCBSService:ReqloginCBSUser';
  }

  public get apiResponseName(): string {
    return 'isgCBSService:ResloginCBSUser';
  }

  public get tokenScope(): string {
    return ISG_TOKEN_SCOPES.LOGIN;
  }

  public get tokenEndpointPath(): string {
    return ISG_TOKEN_ENDPOINTS.LOGIN;
  }

  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.ISG_LOGIN_TOKEN;
  }

  public requestKeyMap(): Record<keyof LoginRequestDataType, keyof LoginApiRequestDataType> {
    return {
      userId: 'userId',
      password: 'password',
    };
  }

  public responseKeyMap(): Record<keyof LoginApiResponseDataType, keyof LoginResponseDataType> {
    return {
      result: 'result',
      errCode: 'errCode',
      msg: 'msg',
      tokenId: 'tokenId',
    };
  }

  public get defaultRequestData(): DeepPartial<LoginRequestDataType> {
    return {
      userId: this.userId,
      password: this.password,
    };
  }
}
