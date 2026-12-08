import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';
import { CredilioApiResponseType } from '../contracts/types/core';

export type CreditCardLeadRequestType = {
  mobile: number;
  pan?: string;
  fullName: string;
  lastName: string;
  pincode: number;
  employmentType: CustomerEmploymentTypeEnum;
  netMonthlySalary?: number;
  annualIncome?: number;
  isTermsAccepted: boolean;
  code?: string;
  utmOrgCode?: string;
};

export type CreditCardLeadResponseType = CredilioApiResponseType<{ redirectUrl: string; adminLeadDetailUrl: string }>;

export default class CreditCardLeadService extends Base<CreditCardLeadRequestType, CreditCardLeadResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/lead/new';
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
