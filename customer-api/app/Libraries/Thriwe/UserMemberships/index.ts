import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import { UserMembershipType } from '../contract/types';
import Validator from './Validator';

export type UserMembershipsRequestDataType = {
  userId: string;
};

type UserMembershipsApiRequestDataType = {
  userId: string;
};

type UserMembershipsApiResponseDataType = {
  results: UserMembershipType[];
};

export type UserMembershipsResponseDataType = {
  results: UserMembershipType[];
};

export default class UserMembershipsApiService extends Base<
  UserMembershipsRequestDataType,
  UserMembershipsApiRequestDataType,
  UserMembershipsApiResponseDataType,
  UserMembershipsResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.GET;
  }

  public get serviceEndpoint(): string {
    return `client/memberships`;
  }

  public requestKeyMap(): Record<keyof UserMembershipsRequestDataType, keyof UserMembershipsApiRequestDataType> {
    return {
      userId: 'userId',
    };
  }

  public responseKeyMap(): Record<keyof UserMembershipsApiResponseDataType, keyof UserMembershipsResponseDataType> {
    return {
      results: 'results',
    };
  }
}
