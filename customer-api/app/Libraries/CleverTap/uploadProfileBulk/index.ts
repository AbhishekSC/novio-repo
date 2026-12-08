import Validator from './Validator';
import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import { CleverTapApiResponseStatusEnum, CleverTapTypeEnum } from '../contract/enums';

export type UploadProfileBulkRequestDataType = {
  profiles: {
    type?: CleverTapTypeEnum;
    timestamp: number;
    identity: string;
    profileData: Record<string, unknown>;
  }[];
};

type UploadProfileBulkApiRequestDataType = {
  d: {
    type?: CleverTapTypeEnum;
    ts: number;
    identity: string;
    profileData: Record<string, unknown>;
  }[];
};

export type UploadProfileBulkResponseDataType = {
  status: CleverTapApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

type UploadProfileBulkApiResponseDataType = {
  status: CleverTapApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

export default class UploadProfileBulk extends Base<
  UploadProfileBulkRequestDataType,
  UploadProfileBulkApiRequestDataType,
  UploadProfileBulkApiResponseDataType,
  UploadProfileBulkResponseDataType
> {
  public method = HttpMethodEnum.GET;

  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof UploadProfileBulkRequestDataType, keyof UploadProfileBulkApiRequestDataType> {
    return {
      profiles: 'd',
    };
  }

  public processRequestBeforeQuery(data: Partial<Record<string, unknown>>): Record<string, unknown> {
    const d = (data.d as UploadProfileBulkRequestDataType['profiles']) || [];
    return {
      d: d.map((profile) => ({
        type: profile.type || CleverTapTypeEnum.PROFILE,
        ts: profile.timestamp,
        identity: profile.identity,
        profileData: profile.profileData,
      })),
    };
  }

  public responseKeyMap(): Record<keyof UploadProfileBulkApiResponseDataType, keyof UploadProfileBulkResponseDataType> {
    return {
      status: 'status',
      processed: 'processed',
      unprocessed: 'unprocessed',
    };
  }

  public get defaultRequestData(): Partial<UploadProfileBulkRequestDataType> {
    return {
      profiles: [],
    };
  }

  public get serviceEndpoint(): string {
    return '1/upload';
  }
}
