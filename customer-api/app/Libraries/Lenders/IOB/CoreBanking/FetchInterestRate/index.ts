import { IOB_API_ENDPOINTS, IOB_CHANNEL_IDS, IOB_TOKEN_ENDPOINTS, IOB_TOKEN_SCOPES } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';
import Base from '../Base';
import Validator from './Validator';

export type FetchInterestRateRequestDataType = {
  requestUuid: string;
  channelId?: string;
  cifId: string;
  crncyCode?: string;
  amountValue: string;
  depositPeriodDays?: string;
  depositPeriodMonths?: string;
  schmCode?: string;
  tblCode?: string;
};

export type FetchInterestRateResponseDataType = {
  requestUuid: string;
  channelId: string;
  status: string;
  intRate: number;
  intTblCode: string;
};

export type FetchInterestRateApiRequestDataType = {
  RequestUUID: string;
  ChannelId: string;
  cifId: string;
  crncyCode: string;
  amountValue: string;
  depositPeriodDays: string;
  depositPeriodMonths: string;
  schmCode: string;
  tblCode: string;
};

export type FetchInterestRateApiResponseDataType = {
  requestUuid: string;
  channelId: string;
  status: string;
  intRate: number;
  intTblCode: string;
};

export default class FetchInterestRateService extends Base<
  FetchInterestRateRequestDataType,
  FetchInterestRateApiRequestDataType,
  FetchInterestRateApiResponseDataType,
  FetchInterestRateResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof FetchInterestRateRequestDataType, keyof FetchInterestRateApiRequestDataType> {
    return {
      requestUuid: 'RequestUUID',
      channelId: 'ChannelId',
      cifId: 'cifId',
      crncyCode: 'crncyCode',
      amountValue: 'amountValue',
      depositPeriodDays: 'depositPeriodDays',
      depositPeriodMonths: 'depositPeriodMonths',
      schmCode: 'schmCode',
      tblCode: 'tblCode',
    };
  }

  public responseKeyMap(): Record<keyof FetchInterestRateApiResponseDataType, keyof FetchInterestRateResponseDataType> {
    return {
      requestUuid: 'requestUuid',
      channelId: 'channelId',
      status: 'status',
      intRate: 'intRate',
      intTblCode: 'intTblCode',
    };
  }

  public processRequestBeforeQuery(requestData: FetchInterestRateRequestDataType): Record<string, unknown> {
    return {
      RequestUUID: requestData.requestUuid,
      ChannelId: requestData.channelId,
      Body: {
        cifId: requestData.cifId,
        crncyCode: requestData.crncyCode,
        amountValue: requestData.amountValue,
        depositPeriodDays: requestData.depositPeriodDays,
        depositPeriodMonths: requestData.depositPeriodMonths,
        schmCode: requestData.schmCode,
        tblCode: requestData.tblCode ?? '',
      },
    };
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const responseData = data as {
      Header: {
        RequestUUID: string;
        ChannelId: string;
        Status: string;
      };
      Body: {
        INT_RATE: string;
        INT_TBL_CODE: string;
      }[];
    };

    return {
      requestUuid: responseData?.Header?.RequestUUID,
      channelId: responseData?.Header?.ChannelId,
      status: responseData?.Header?.Status,
      intRate: parseFloat(responseData?.Body?.[0]?.INT_RATE),
      intTblCode: responseData?.Body?.[0]?.INT_TBL_CODE,
    };
  }

  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.FETCH_INTEREST_RATE;
  }

  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.FETCH_INTEREST_RATE;
  }

  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.FETCH_INTEREST_RATE_TOKEN;
  }

  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.FETCH_INTEREST_RATE;
  }

  public get defaultRequestData(): Partial<FetchInterestRateRequestDataType> {
    return {
      channelId: IOB_CHANNEL_IDS.ESB,
      crncyCode: 'INR',
      schmCode: 'RDP',
      depositPeriodDays: '0',
      depositPeriodMonths: '12',
    };
  }
}
