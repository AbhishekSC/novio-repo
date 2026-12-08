import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import { NovioTrackingDataType } from 'Contracts/types/NovioTracking';

export type UpdateFdAmountRequestType = {
  applicationId: number;
  fdAmount: number;
};

export type UpdateFdAmountResponseDataType = NovioTrackingDataType & {
  success?: boolean;
  message?: string;
  [key: string]: unknown;
};

export type UpdateFdAmountResponseType = CredilioApiResponseType<UpdateFdAmountResponseDataType>;

export default class UpdateFdAmountService extends Base<UpdateFdAmountRequestType, UpdateFdAmountResponseDataType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/spense/update-fd-amount';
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
