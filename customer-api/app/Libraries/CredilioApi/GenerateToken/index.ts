import _ from 'lodash';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import Validator from './Validator';

export type GenerateTokenRequestDataType = {
  userId: number;
};

export type GenerateTokenResponseAPIDataType = {
  type: string;
  token: string;
};

export type GenerateTokenResponseDataType = CredilioApiResponseType<GenerateTokenResponseAPIDataType>;

export default class GenerateTokenService extends Base<GenerateTokenRequestDataType, GenerateTokenResponseDataType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/token/generate';
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public processResponseBeforeTranspose(data: Record<string, any>): Record<string, any> {
    if (data?.result?.message) {
      const message = data.result.message;
      const payload = _.omit(data, 'result');
      return {
        ...payload,
        message,
      };
    }

    return data;
  }
}
