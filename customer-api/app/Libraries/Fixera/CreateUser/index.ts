import Base from '../Base';
import Validator from './Validator';

export type CreateUserRequestDataType = {
  mobile: string;
};

type CreateUserApiRequestDataType = {
  phone: string;
};

type CreateUserApiResponseType = {
  f_partner_user_id: string;
};

export type CreateUserResponseType = {
  fixeraUserId: string;
};

export default class CreateFixeraUser extends Base<
  CreateUserRequestDataType,
  CreateUserApiRequestDataType,
  CreateUserApiResponseType,
  CreateUserResponseType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof CreateUserRequestDataType, keyof CreateUserApiRequestDataType> {
    return {
      mobile: 'phone',
    };
  }

  public responseKeyMap(): Record<keyof CreateUserApiResponseType, keyof CreateUserResponseType> {
    return {
      f_partner_user_id: 'fixeraUserId',
    };
  }

  public get serviceEndpoint(): string {
    return 'api/v2/new';
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public processResponseBeforeTranspose(data: Record<string, any>): Record<string, any> {
    if (data?.partnerUser) {
      return {
        ...data.partnerUser,
      };
    }
    return data;
  }
}
