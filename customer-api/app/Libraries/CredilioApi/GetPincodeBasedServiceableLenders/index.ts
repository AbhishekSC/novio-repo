import _ from 'lodash';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import Validator from './Validator';

type PincodeServiceableLendersRequestDataType = {
  pincode: number;
};

export type PincodeServiceableLendersDetailType = {
  lenderIds: string[];
  activeLenderCount: number;
};

export type PincodeServiceableLendersResponseDataType = CredilioApiResponseType<PincodeServiceableLendersDetailType>;

export default class GetPincodeBasedServiceableLenders extends Base<
  PincodeServiceableLendersRequestDataType,
  PincodeServiceableLendersResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/pincode-base-lenders';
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
