import Validator from './Validator';
import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import { CleverTapSbmApiResponseStatusEnum, CleverTapSbmTypeEnum } from '../contract/enums';

export type UploadProfileRequestDataType = {
  type?: CleverTapSbmTypeEnum;
  timestamp: number;
  identity: string;
  profileData: Record<string, unknown>;
};

export type UpdateProfileDataPayloadType = {
  reportDate: string;
  contactNumber: string;
  creditLimitRange: string;
  ageBucket: string;
  topUpFdCount: string;
  topUpFdCountInCurrentMonth: string;
  cardIssueDate: string;
  billGeneratedDate: string;
  physicalCard: string;
  virtualCard: string;
  activeCard: string;
  closed: string;
  firstTransactionDone: string;
  transactionDoneInCurrentMonth: string;
  transactionAmountInCurrentMonthRange: string;
  transactionDoneInPreviousMonth: string;
  transactionAmountInPreviousMonthRange: string;
  totalOutstandingRange: string;
  pendingAmountStatus: string;
  daysPastDue: string;
};

type UploadProfileApiRequestDataType = {
  type?: CleverTapSbmTypeEnum;
  ts: number;
  identity: string;
  profileData: Record<string, unknown>;
};

export type UploadProfileResponseDataType = {
  status: CleverTapSbmApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapSbmApiResponseStatusEnum;
    code: number;
    error: Record<string, unknown>;
  }[];
};

type UploadProfileApiResponseDataType = {
  status: CleverTapSbmApiResponseStatusEnum;
  processed: number;
  unprocessed: {
    status: CleverTapSbmApiResponseStatusEnum;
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
      type: CleverTapSbmTypeEnum.PROFILE,
    };
  }

  public get serviceEndpoint(): string {
    return '1/upload';
  }
}
