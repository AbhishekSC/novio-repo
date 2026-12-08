import axios, { AxiosResponse } from 'axios';
import Base from '../Base';
import Utils from 'App/Utils/Utils';
import { SpenseErrorCodeEnum } from 'Contracts/enums/ErrorCode';
import Validator from './Validator';
import Event from '@ioc:Adonis/Core/Event';

export type MigrationPreviewOutstandingRequestDataType = {
  phone: string;
};

type MigrationPreviewOutstandingApiRequestDataType = {
  phone: string;
};

type MigrationPreviewOutstandingApiResponseDataType = {
  message: string;
  type: string;
  code: string;
  data: {
    total_payable: number;
  };
};

export type MigrationPreviewOutstandingResponseDataType = {
  message: string;
  type: string;
  code: string;
  data: {
    totalPayable: number;
  };
};

export default class MigrationPreviewOutstandingService extends Base<
  MigrationPreviewOutstandingRequestDataType,
  MigrationPreviewOutstandingApiRequestDataType,
  MigrationPreviewOutstandingApiResponseDataType,
  MigrationPreviewOutstandingResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return Utils.isProduction()
      ? '/sbm_smt_prd/api/banking/sbm/credit_card_migration/CRE/card/preview_outstanding'
      : '/sbm_smt_uat/api/banking/sbm/credit_card_migration/CRE/card/preview_outstanding';
  }

  public requestKeyMap(): Record<
    keyof MigrationPreviewOutstandingRequestDataType,
    keyof MigrationPreviewOutstandingApiRequestDataType
  > {
    return {
      phone: 'phone',
    };
  }

  public responseKeyMap(): Record<
    keyof MigrationPreviewOutstandingApiResponseDataType,
    keyof MigrationPreviewOutstandingResponseDataType
  > {
    return {
      message: 'message',
      type: 'type',
      code: 'code',
      data: 'data',
    };
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    if (data.data && typeof data.data === 'object') {
      const responseData = data.data as { total_payable?: number };
      return {
        ...data,
        data: {
          totalPayable: responseData.total_payable,
        },
      };
    }
    return data;
  }

  public override async postQuery(data: Record<string, unknown>): Promise<AxiosResponse> {
    const { phone } = data as MigrationPreviewOutstandingApiRequestDataType;

    const url = `${this.apiEndpointUrl}?phone=${phone}`;

    const options = {
      timeout: this.timeout,
      headers: {
        kid: this.apiKey.spenseKeyId,
        username: this.apiKey.spenseUsername,
        password: this.apiKey.spensePassword,
        Authorization: `Bearer ${this.jwtToken}`,
      },
    };

    try {
      return await axios.get(url, options);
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
