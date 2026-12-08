import _ from 'lodash';
import Base from 'App/Libraries/CredilioApi/Base';
import Validator from 'App/Libraries/CredilioApi/CustomerHistory/Validator';
import { CredilioApiResponseType } from '../contracts/types/core';
import { DateTime } from 'luxon';

export type CustomerHistoryRequestType = {
  pan?: string;
  mobile: number;
};

export type CustomerHistoryResponseDataType = {
  mobile: number;
  createdAt: DateTime;
  leadType: string;
  sourceType: string;
  sourceName: string;
};

export type CustomerHistoryResponseType = CredilioApiResponseType<CustomerHistoryResponseDataType>;

export default class CustomerHistoryApiService extends Base<CustomerHistoryRequestType, CustomerHistoryResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/customer-history';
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
