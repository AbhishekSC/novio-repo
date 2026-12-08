import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { CredilioCustomerProfileType } from '../contracts/types/CustomerProfile';
import { CredilioApiResponseType } from '../contracts/types/core';

export type FetchCustomerProfileRequestDataType = {
  pan: string;
};

export type FetchCustomerProfileResponseDataType = CredilioApiResponseType<CredilioCustomerProfileType>;

export default class FetchCustomerProfileService extends Base<
  FetchCustomerProfileRequestDataType,
  FetchCustomerProfileResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/check-pan';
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
