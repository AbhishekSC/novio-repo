import _ from 'lodash';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import Validator from './Validator';

export type SignzyRequestDataType = {
  pan: string;
  name?: string;
  dob?: string;
};

export interface SignzySuccessResponseType {
  dob: string;
  pan: string;
  name: string;
  panStatus: string;
  seedingStatus: string;
}

export type SignzyApiResponseDataType = CredilioApiResponseType<SignzySuccessResponseType>;

export default class SignzyApiService extends Base<SignzyRequestDataType, SignzyApiResponseDataType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/signzy/pan-detail/validate';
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
