import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';
import { CredilioApiResponseType } from '../contracts/types/core';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';

export type FetchCustomerLeadSourceRequestDataType = {
  customerLeadId: number;
};

export type FetchCustomerLeadSourceResponseDataType = CredilioApiResponseType<{
  source: CustomerLeadSourceTypeEnum;
  organizationName: string;
  channelName: string;
}>;

export default class FetchCustomerLeadSourceType extends Base<
  FetchCustomerLeadSourceRequestDataType,
  FetchCustomerLeadSourceResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/source';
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
