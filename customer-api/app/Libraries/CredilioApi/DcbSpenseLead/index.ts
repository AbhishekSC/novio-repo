import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';
import { CredilioApiResponseType } from '../contracts/types/core';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';

export type DcbLeadRequestType = {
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
  status?: string;
  creditCardVariant?: string;
};

export type DcbLeadResponseType = CredilioApiResponseType<{
  leadId?: number;
  mobile?: string;
  message?: string;
  sourceType?: CustomerLeadSourceTypeEnum;
  organizationName?: string;
  channelName?: string;
}>;

export default class DcbLeadService extends Base<DcbLeadRequestType, DcbLeadResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/dcb-spense/lead/new';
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
