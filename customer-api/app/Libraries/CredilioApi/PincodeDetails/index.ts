import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';
import { CredilioApiResponseType } from '../contracts/types/core';

type PincodeDetailsRequestDataType = {
  pincodes: number[];
  lenderId?: string;
  productId?: string;
};

export type PincodeDetailsType = {
  pincode: number;
  city: string;
  state: string;
  shortState: string;
};

export type PincodeDetailsResponseDataType = CredilioApiResponseType<PincodeDetailsType[]>;

export default class PincodeDetailService extends Base<PincodeDetailsRequestDataType, PincodeDetailsResponseDataType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/pincode-details';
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
