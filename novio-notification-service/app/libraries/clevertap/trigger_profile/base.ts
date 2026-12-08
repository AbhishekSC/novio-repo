import { type CleverTapApiResponseStatusEnum, NotificationTypeEnum } from '../contracts/enum/index.js';
import Base from '../base.js';
import { HttpMethodEnum } from '#contracts/enums/core';
import { Validator } from './validator.js';

export type CleverTapEventProfileType = {
  type?: NotificationTypeEnum;
  timestamp: number;
  identity: string;
  profileData: Record<string, unknown>;
};

type UploadCleverTapProfileApiRequestDataType = {
  type?: NotificationTypeEnum;
  ts: number;
  identity: string;
  profileData: Record<string, unknown>;
};

export type UploadCleverTapProfileResponseDataType = {
  status: CleverTapApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

type UploadCleverTapProfileApiResponseDataType = {
  status: CleverTapApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

export default class UploadProfileService extends Base<
  CleverTapEventProfileType,
  UploadCleverTapProfileApiRequestDataType,
  UploadCleverTapProfileApiResponseDataType,
  UploadCleverTapProfileResponseDataType
> {
  public method = HttpMethodEnum.GET;

  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof CleverTapEventProfileType, keyof UploadCleverTapProfileApiRequestDataType> {
    return {
      type: 'type',
      timestamp: 'ts',
      profileData: 'profileData',
      identity: 'identity',
    };
  }

  public processRequestBeforeQuery(data: Partial<Record<string, unknown>>): Record<string, unknown> {
    return {
      d: [data],
    };
  }

  public responseKeyMap(): Record<
    keyof UploadCleverTapProfileApiResponseDataType,
    keyof UploadCleverTapProfileResponseDataType
  > {
    return {
      status: 'status',
      processed: 'processed',
      unprocessed: 'unprocessed',
    };
  }

  public get defaultRequestData(): Partial<CleverTapEventProfileType> {
    return {
      type: NotificationTypeEnum.PROFILE,
    };
  }

  public get serviceEndpoint(): string {
    return '1/upload';
  }
}
