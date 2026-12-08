import _ from 'lodash';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import Validator from './validator';
import { CustomerLeadResponseType } from '../contracts/types/CustomerLead';

export type FetchCustomerLeadDetailsRequestDataType = {
  leadId?: number;
};

export type FetchCustomerLeadDetailsResponseDataType = CredilioApiResponseType<CustomerLeadResponseType>;

export default class FetchCustomerLeadDetails extends Base<
  FetchCustomerLeadDetailsRequestDataType,
  FetchCustomerLeadDetailsResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/lead-details';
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
