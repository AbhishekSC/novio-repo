import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';
import { CredilioApiResponseType } from '../contracts/types/core';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { NovioTrackingDataType } from 'Contracts/types/NovioTracking';

export type SbmLeadRequestType = {
  mobile: number;
  pan: string;
  pincode?: number;
  fullName: string;
  lastName: string;
  code?: string;
  employmentType?: CustomerEmploymentTypeEnum;
  netMonthlySalary?: number;
  annualIncome?: number;
  subStatus: string;
  referrer?: string;
  utmSource?: string;
  utmCampaign?: string;
  utmMeta?: Record<string, unknown>;
  organizationCode?: string;
  email: string;
  sbmVersion?: string;
  isSbmVisaMigrationUser?: boolean;
};

export type SbmLeadResponseType = CredilioApiResponseType<
  {
    leadId?: number;
    mobile?: string;
    message?: string;
    sourceType?: CustomerLeadSourceTypeEnum;
    organizationName?: string;
    channelName?: string;
  } & NovioTrackingDataType
>;

export default class SbmLeadService extends Base<SbmLeadRequestType, SbmLeadResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/sbm/lead/new';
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
