import axios, { AxiosResponse } from 'axios';
import Base from '../Base';
import Utils from 'App/Utils/Utils';
import { SpenseErrorCodeEnum } from 'Contracts/enums/ErrorCode';
import Validator from './Validator';
import Event from '@ioc:Adonis/Core/Event';

export type UserRetentionRequestDataType = {
  phone: number;
  description: string;
  srNumber: string;
};

type UserRetentionApiRequestDataType = {
  sr_number: string;
  description: string;
  phone: number;
};

type UserRetentionApiResponseDataType = {
  message: string;
  type: string;
  code?: string;
};

export type UserRetentionResponseDataType = {
  message: string;
  type: string;
  code?: string;
};

export default class UserRetentionService extends Base<
  UserRetentionRequestDataType,
  UserRetentionApiRequestDataType,
  UserRetentionApiResponseDataType,
  UserRetentionResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return '';
  }

  public requestKeyMap(): Record<keyof UserRetentionRequestDataType, keyof UserRetentionApiRequestDataType> {
    return {
      description: 'description',
      phone: 'phone',
      srNumber: 'sr_number',
    };
  }

  public responseKeyMap(): Record<keyof UserRetentionApiResponseDataType, keyof UserRetentionResponseDataType> {
    return {
      message: 'message',
      type: 'type',
      code: 'code',
    };
  }

  public override async postQuery(data: Record<string, unknown>): Promise<AxiosResponse> {
    const { phone, ...payload } = data as UserRetentionRequestDataType & UserRetentionApiRequestDataType;

    const basePath = Utils.isProduction() ? '/sbm_smt_prd/api/banking' : '/sbm_smt_uat/api/banking';
    const url = `${this.apiBaseUrl}${basePath}/sbm/credit_card/CRE/card/closure/retain?phone=${phone}`;

    const options = {
      timeout: this.timeout,
      headers: {
        kid: this.apiKey.spenseKeyId,
        Authorization: `Bearer ${this.jwtToken}`,
      },
    };

    try {
      return await axios.post(url, payload, options);
    } catch (error) {
      Event.emit('log-object', {
        error: { code: SpenseErrorCodeEnum.SPENSE_STREAM_TIMEOUT_ERROR },
        context: 'spense',
        message: 'spense-error',
      });
      return error.response;
    }
  }
}
