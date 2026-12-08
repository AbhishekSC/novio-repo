import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import MixpanelProfileValidator from './validator';

export type UploadProfileRequestDataType = {
  token: string;
  distinctId: string;
  profileData: Record<string, unknown>;
};

type UploadProfileApiRequestDataType = {
  $token: string;
  $distinct_id: string;
  $set: Record<string, unknown>;
};

type UploadProfileApiResponseDataType = {
  status: string;
  error: string;
};

export type UploadProfileResponseDataType = {
  status: string;
  error: string;
};

export default class UploadProfile extends Base<
  UploadProfileRequestDataType,
  UploadProfileApiRequestDataType,
  UploadProfileApiResponseDataType,
  UploadProfileResponseDataType
> {
  public method = HttpMethodEnum.POST;

  constructor() {
    super(MixpanelProfileValidator);
  }

  public requestKeyMap(): Record<keyof UploadProfileRequestDataType, keyof UploadProfileApiRequestDataType> {
    return {
      token: '$token',
      distinctId: '$distinct_id',
      profileData: '$set',
    };
  }

  public responseKeyMap(): Record<keyof UploadProfileApiResponseDataType, keyof UploadProfileResponseDataType> {
    return {
      status: 'status',
      error: 'error',
    };
  }

  public get serviceEndpoint(): string {
    return 'engage';
  }
}
