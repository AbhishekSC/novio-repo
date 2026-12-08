import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import { BenefitGroupType } from '../contract/types';

export type GetBenefitGroupsRequestDataType = Record<string, unknown>;

type GetBenefitGroupsApiRequestDataType = Record<string, unknown>;

type GetBenefitGroupsApiResponseDataType = {
  results: BenefitGroupType[];
  count: number;
};

export type GetBenefitGroupsResponseDataType = {
  results: BenefitGroupType[];
  count: number;
};

export default class GetBenefitGroupsApiService extends Base<
  GetBenefitGroupsRequestDataType,
  GetBenefitGroupsApiRequestDataType,
  GetBenefitGroupsApiResponseDataType,
  GetBenefitGroupsResponseDataType
> {
  constructor() {
    super();
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.GET;
  }

  public get serviceEndpoint(): string {
    return `v2/client/benefit-groups`;
  }

  public requestKeyMap(): Record<keyof GetBenefitGroupsRequestDataType, keyof GetBenefitGroupsApiRequestDataType> {
    return {};
  }

  public responseKeyMap(): Record<keyof GetBenefitGroupsApiResponseDataType, keyof GetBenefitGroupsResponseDataType> {
    return {
      results: 'results',
      count: 'count',
    };
  }
}
