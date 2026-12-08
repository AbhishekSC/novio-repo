import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import Validator from './Validator';

export type MarkLeadExpiredRequestType = {
  leadId: number;
};

export type MarkLeadExpiredResponseType = CredilioApiResponseType<{
  success: boolean;
  message?: string;
}>;

export default class MarkLeadExpiredService extends Base<MarkLeadExpiredRequestType, MarkLeadExpiredResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/mark-lead-expired';
  }
}
