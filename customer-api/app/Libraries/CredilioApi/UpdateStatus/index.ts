import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import { NovioTrackingDataType } from 'Contracts/types/NovioTracking';

export type UpdateStatusRequestType = {
  applicationId: number;
  data: {
    current: string;
    subStatus?: string | null;
    bankApplicationReferenceNo?: string;
    spenseCreatedAt?: string | null;
    canUpdateLeadStatus: boolean;
    utmReferrer?: string;
    utmSource?: string;
    utmCampaign?: string;
    aadhaarExpiryDate?: string;
    fdApplicationFlow?: string;
    fdAmount?: number;
    isSbmVisaMigrationUser?: boolean;
    remark?: string;
  };
};

export type UpdateStatusResponseDataType = NovioTrackingDataType & {
  success?: boolean;
  message?: string;
  [key: string]: unknown;
};

export type UpdateStatusResponseType = CredilioApiResponseType<UpdateStatusResponseDataType>;

export default class UpdateStatusService extends Base<UpdateStatusRequestType, UpdateStatusResponseDataType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/application/update-status';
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
