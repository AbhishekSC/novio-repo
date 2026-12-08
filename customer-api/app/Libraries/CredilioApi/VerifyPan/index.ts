import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';
import { CredilioApiResponseType } from '../contracts/types/core';

export type VerifyPanRequestType = {
  pan: string;
  name: string;
};

export type VerifyPanResponseDataType = {
  isPanValid: boolean;
};

export type VerifyPanResponseType = CredilioApiResponseType<VerifyPanResponseDataType>;

export default class VerifyPan extends Base<VerifyPanRequestType, VerifyPanResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/verify-pan';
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
