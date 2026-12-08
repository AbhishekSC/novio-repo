import { type CleverTapApiResponseStatusEnum, NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { HttpMethodEnum } from '#contracts/enums/core';
import { Validator } from './validator.js';
import Base from '../base.js';

export type CleverTapEventType = {
  type?: NotificationTypeEnum;
  timestamp: number;
  identity: string;
  eventName: string;
  eventData: Record<string, unknown>;
};

type UploadCleverTapEventApiRequestDataType = {
  type?: string;
  ts: number;
  identity: string;
  evtName: string;
  evtData: Record<string, unknown>;
};

export type UploadCleverTapEventResponseDataType = {
  status: CleverTapApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

type UploadCleverTapEventApiResponseDataType = {
  status: CleverTapApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

export default class UploadEventService extends Base<
  CleverTapEventType,
  UploadCleverTapEventApiRequestDataType,
  UploadCleverTapEventApiResponseDataType,
  UploadCleverTapEventResponseDataType
> {
  public method = HttpMethodEnum.GET;

  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof CleverTapEventType, keyof UploadCleverTapEventApiRequestDataType> {
    return {
      type: 'type',
      timestamp: 'ts',
      eventName: 'evtName',
      eventData: 'evtData',
      identity: 'identity',
    };
  }

  public processRequestBeforeQuery(data: Partial<Record<string, unknown>>): Record<string, unknown> {
    return {
      d: [data],
    };
  }

  public responseKeyMap(): Record<
    keyof UploadCleverTapEventApiResponseDataType,
    keyof UploadCleverTapEventResponseDataType
  > {
    return {
      status: 'status',
      processed: 'processed',
      unprocessed: 'unprocessed',
    };
  }

  public get defaultRequestData(): Partial<CleverTapEventType> {
    return {
      type: NotificationTypeEnum.EVENT,
    };
  }

  public get serviceEndpoint(): string {
    return '1/upload';
  }
}
