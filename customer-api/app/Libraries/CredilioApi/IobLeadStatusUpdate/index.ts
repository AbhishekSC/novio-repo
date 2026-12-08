import _ from 'lodash';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import Validator from './Validator';

export type UpdateIobStatusRequestType = {
  applicationId: number;
  data: {
    current: string;
    subStatus?: string | null;
    bankApplicationReferenceNo?: string;
  };
};

export type UpdateIobStatusResponseDataType = Record<string, unknown>;

export type UpdateStatusResponseType = CredilioApiResponseType<UpdateIobStatusResponseDataType>;

export default class UpdateIobStatusService extends Base<UpdateIobStatusRequestType, UpdateIobStatusResponseDataType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/iob/update-status';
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
