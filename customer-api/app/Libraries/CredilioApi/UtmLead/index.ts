import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';
import { ApplicationFormType } from 'Contracts/types/ApplicationForm';
import { CredilioApiResponseType } from '../contracts/types/core';

export type UtmLeadRequestType = {
  mobile: number;
  pan?: string;
  fullName: string;
  lastName: string;
  pincode?: number;
  employmentType?: CustomerEmploymentTypeEnum;
  netMonthlySalary?: number;
  annualIncome?: number;
  creditCardMasterId: string;
  code?: string;
  utmOrgCode?: string;
};

export type UtmLeadResponseType = CredilioApiResponseType<{ application?: ApplicationFormType; message?: string }>;

export default class UtmLeadService extends Base<UtmLeadRequestType, UtmLeadResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/lead/utm/new';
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
