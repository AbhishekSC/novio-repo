import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import { LenderEnum } from 'Contracts/enums/Lender';

export type GetFilterCustomerLeadRequestDataType = {
  type: string;
};

export type FilterCustomerLeadResponseType = {
  lastMonthCount: number;
  currentMonthCount: number;
  currentDateCount: number;
  lastHourCount: number;
  lenderId: LenderEnum;
};

export type GetFilterCustomerLeadResponseDataType = CredilioApiResponseType<FilterCustomerLeadResponseType[]>;

export default class GetFilterCustomerLeadsService extends Base<
  GetFilterCustomerLeadRequestDataType,
  GetFilterCustomerLeadResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/applications/filter';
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
