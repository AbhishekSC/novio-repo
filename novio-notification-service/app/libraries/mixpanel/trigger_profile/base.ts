import { HttpMethodEnum } from '#contracts/enums/core';
import Base from '../base.js';
import { Validator } from './validator.js';

export type MixpanelEventProfileType = {
  token: string;
  distinctId: string;
  profileData: Record<string, unknown>;
};

type UploadMixpanelProfileApiRequestDataType = {
  $token: string;
  $distinct_id: string;
  $set: Record<string, unknown>;
};

type UploadMixpanelProfileApiResponseDataType = {
  status: string;
  error: string;
};

export type UploadMixpanelProfileResponseDataType = {
  status: string;
  error: string;
};

export default class UploadMixpanelProfile extends Base<
  MixpanelEventProfileType,
  UploadMixpanelProfileApiRequestDataType,
  UploadMixpanelProfileApiResponseDataType,
  UploadMixpanelProfileResponseDataType
> {
  public method = HttpMethodEnum.POST;

  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof MixpanelEventProfileType, keyof UploadMixpanelProfileApiRequestDataType> {
    return {
      token: '$token',
      distinctId: '$distinct_id',
      profileData: '$set',
    };
  }

  public responseKeyMap(): Record<
    keyof UploadMixpanelProfileApiResponseDataType,
    keyof UploadMixpanelProfileResponseDataType
  > {
    return {
      status: 'status',
      error: 'error',
    };
  }

  public get serviceEndpoint(): string {
    return 'engage';
  }
}
