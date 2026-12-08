import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { CredilioProCreditCardResponseType } from '../contracts/types/CreditCard';
import { CredilioApiResponseType } from '../contracts/types/core';

export type FetchCreditCardsRequestDataType = {
  pan?: string;
  mobile?: number;
};

export type FetchCreditCardsResponseDataType = CredilioApiResponseType<CredilioProCreditCardResponseType[]>;

export default class FetchCustomerCreditCardService extends Base<
  FetchCreditCardsRequestDataType,
  FetchCreditCardsResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/cards';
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
