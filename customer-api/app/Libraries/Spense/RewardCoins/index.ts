import Base from '../Base';
import Validator from './Validator';
import axios, { AxiosResponse } from 'axios';
import { SbmRewardsPointType } from '../contract';
import Event from '@ioc:Adonis/Core/Event';
import { SpenseErrorCodeEnum } from 'Contracts/enums/ErrorCode';
import Utils from 'App/Utils/Utils';

export type RewardsCoinsRequestDataType = {
  limit: number;
  page: number;
  date: string;
};

type RewardsCoinsApiRequestDataType = {
  limit: number;
  page: number;
  date: string;
};

type RewardsCoinsApiResponseDataType = {
  page: number;
  limit: number;
  total_pages: number;
  total_records: number;
  status: string;
  response: {
    user: string;
    points_type: SbmRewardsPointType[];
  }[];
};

export type RewardsCoinsResponseDataType = {
  page: number;
  limit: number;
  totalPages: number;
  totalRecords: number;
  status: string;
  response: {
    user: string;
    points_type: SbmRewardsPointType[];
  }[];
};

export class RewardCoins extends Base<
  RewardsCoinsRequestDataType,
  RewardsCoinsApiRequestDataType,
  RewardsCoinsApiResponseDataType,
  RewardsCoinsResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return Utils.isProduction()
      ? '/sbm_smt_prd/api/banking/sbm/credit_card/CRE/rewards/points'
      : '/sbm_smt_uat/api/banking/sbm/credit_card/CRE/rewards/points';
  }

  public requestKeyMap(): Record<keyof RewardsCoinsRequestDataType, keyof RewardsCoinsApiRequestDataType> {
    return {
      limit: 'limit',
      page: 'page',
      date: 'date',
    };
  }

  public responseKeyMap(): Record<keyof RewardsCoinsApiResponseDataType, keyof RewardsCoinsResponseDataType> {
    return {
      page: 'page',
      limit: 'limit',
      total_pages: 'totalPages',
      total_records: 'totalRecords',
      status: 'status',
      response: 'response',
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async postQuery(data: Record<string, any>): Promise<AxiosResponse> {
    try {
      const options = {
        timeout: this.timeout,
        headers: {
          kid: this.apiKey.spenseKeyId,
          Authorization: `Bearer ${this.jwtToken}`,
        },
      };

      const { limit, page, date } = data;
      const url = `${this.apiEndpointUrl}?limit=${limit}&page=${page}&date=${date}`;

      return axios.get(url, options);
    } catch (error) {
      Event.emit('log-object', {
        error: { code: SpenseErrorCodeEnum.SPENSE_STREAM_TIMEOUT_ERROR },
        context: 'spense',
        message: 'spense-error',
      });
      return error.response;
    }
  }

  public get timeout(): number {
    return 30000;
  }
}
