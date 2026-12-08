import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';

export type CredilioLeadCardIssuedStatusRequestType = {
  leadIds: number[];
};

export type CredilioLeadCardIssuedStatusResponseDataType = number[];

export type CredilioLeadCardIssuedStatusResponseType =
  CredilioApiResponseType<CredilioLeadCardIssuedStatusResponseDataType>;

export default class UpdateStatusService extends Base<
  CredilioLeadCardIssuedStatusRequestType,
  CredilioLeadCardIssuedStatusResponseType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/application/check-card-issued-status';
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
