import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';

export type UpdateDcbCreditCardRequestType = {
  leadId: number;
  data: {
    creditCardVariant: SecuredCreditCardVariantEnum;
  };
};

export type UpdateDcbCreditCardResponseDataType = Record<string, unknown>;

export type UpdateStatusResponseType = CredilioApiResponseType<UpdateDcbCreditCardResponseDataType>;

export default class UpdateDcbCreditCardService extends Base<
  UpdateDcbCreditCardRequestType,
  UpdateDcbCreditCardResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/dcb-spense/update/credit-card';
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
