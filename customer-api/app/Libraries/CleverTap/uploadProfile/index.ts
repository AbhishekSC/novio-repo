import Validator from './Validator';
import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import { CleverTapApiResponseStatusEnum, CleverTapTypeEnum } from '../contract/enums';

export type UploadProfileRequestDataType = {
  type?: CleverTapTypeEnum;
  timestamp: number;
  identity: string;
  profileData: Record<string, unknown>;
};

type UploadProfileApiRequestDataType = {
  type?: CleverTapTypeEnum;
  ts: number;
  identity: string;
  profileData: Record<string, unknown>;
};

export type UploadProfileResponseDataType = {
  status: CleverTapApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

type UploadProfileApiResponseDataType = {
  status: CleverTapApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

export default class UploadProfile extends Base<
  UploadProfileRequestDataType,
  UploadProfileApiRequestDataType,
  UploadProfileApiResponseDataType,
  UploadProfileResponseDataType
> {
  public method = HttpMethodEnum.GET;

  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof UploadProfileRequestDataType, keyof UploadProfileApiRequestDataType> {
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

  public responseKeyMap(): Record<keyof UploadProfileApiResponseDataType, keyof UploadProfileResponseDataType> {
    return {
      status: 'status',
      processed: 'processed',
      unprocessed: 'unprocessed',
    };
  }

  public get defaultRequestData(): Partial<UploadProfileRequestDataType> {
    return {
      type: CleverTapTypeEnum.PROFILE,
    };
  }

  public get serviceEndpoint(): string {
    return '1/upload';
  }
}
