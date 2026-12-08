import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { CredilioApiResponseType } from '../contracts/types/core';
import { NovioTrackingDataType } from 'Contracts/types/NovioTracking';

export type GetOrganizationRequestDataType = {
  organizationCode?: string;
  utmSource?: string;
};

export type OrganizationAttributeResponseDataType = {
  success: boolean;
  organizationName?: string;
  channelName?: string;
} & NovioTrackingDataType;

export type GetOrganizationResponseDataType = CredilioApiResponseType<OrganizationAttributeResponseDataType>;

export default class GetOrganizationAttributeService extends Base<
  GetOrganizationRequestDataType,
  GetOrganizationResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/organization/attribute-details';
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
