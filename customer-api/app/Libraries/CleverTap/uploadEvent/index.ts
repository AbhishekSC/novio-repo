import Validator from './Validator';
import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import { CleverTapApiResponseStatusEnum, CleverTapEventEnum, CleverTapTypeEnum } from '../contract/enums';

export type UploadEventRequestDataType = {
  type?: CleverTapTypeEnum;
  timestamp: number;
  identity: string;
  eventName: CleverTapEventEnum | string;
  eventData: Record<string, unknown>;
};

type UploadEventApiRequestDataType = {
  type?: string;
  ts: number;
  identity: string;
  evtName: CleverTapEventEnum;
  evtData: Record<string, unknown>;
};

export type UploadEventResponseDataType = {
  status: CleverTapApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

type UploadEventApiResponseDataType = {
  status: CleverTapApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

export default class UploadEvent extends Base<
  UploadEventRequestDataType,
  UploadEventApiRequestDataType,
  UploadEventApiResponseDataType,
  UploadEventResponseDataType
> {
  public method = HttpMethodEnum.GET;

  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof UploadEventRequestDataType, keyof UploadEventApiRequestDataType> {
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

  public responseKeyMap(): Record<keyof UploadEventApiResponseDataType, keyof UploadEventResponseDataType> {
    return {
      status: 'status',
      processed: 'processed',
      unprocessed: 'unprocessed',
    };
  }

  public get defaultRequestData(): Partial<UploadEventRequestDataType> {
    return {
      type: CleverTapTypeEnum.EVENT,
    };
  }

  public get serviceEndpoint(): string {
    return '1/upload';
  }
}
