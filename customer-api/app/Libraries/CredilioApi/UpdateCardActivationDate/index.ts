import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import { NovioTrackingDataType } from 'Contracts/types/NovioTracking';

export type UpdateCardActivationDateRequestType = {
  leadId: number;
  cardActivationDate: Date;
};

export type UpdateCardActivationDateResponseDataType = NovioTrackingDataType & {
  success?: boolean;
  message?: string;
  [key: string]: unknown;
};

export type UpdateCardActivationDateResponseType = CredilioApiResponseType<UpdateCardActivationDateResponseDataType>;

export default class UpdateCardActivationDateService extends Base<
  UpdateCardActivationDateRequestType,
  UpdateCardActivationDateResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/spense/update-activation-date';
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
