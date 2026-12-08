import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';

export type UserRegistrationRequestDataType = {
  customerId: string;
};

type UserRegistrationApiRequestDataType = {
  customerId: string;
};

type UserRegistrationApiResponseDataType = {
  message: string;
  status: string;
  code: number;
  user: { userId: string; customerId: string };
};

export type UserRegistrationResponseDataType = {
  message: string;
  status: string;
  code: number;
  user: { userId: string; customerId: string };
};

export default class UserRegistrationApiService extends Base<
  UserRegistrationRequestDataType,
  UserRegistrationApiRequestDataType,
  UserRegistrationApiResponseDataType,
  UserRegistrationResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.POST;
  }

  public get serviceEndpoint(): string {
    return `user/v1/register`;
  }

  public requestKeyMap(): Record<keyof UserRegistrationRequestDataType, keyof UserRegistrationApiRequestDataType> {
    return {
      customerId: 'customerId',
    };
  }

  public responseKeyMap(): Record<keyof UserRegistrationApiResponseDataType, keyof UserRegistrationResponseDataType> {
    return {
      message: 'message',
      status: 'status',
      code: 'code',
      user: 'user',
    };
  }
}
