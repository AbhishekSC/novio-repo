import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';
import { CredilioApiResponseType } from '../contracts/types/core';

export type D2cResumeLinkRequestType = {
  mobile: number;
};

export type D2cResumeLinkResponseType = CredilioApiResponseType<{
  mobile?: string;
  message?: string;
  redirectUrl: string;
}>;

export default class D2cResumeLinkService extends Base<D2cResumeLinkRequestType, D2cResumeLinkResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/d2c/resume-link';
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
