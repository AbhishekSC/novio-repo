import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import { BenefitGroupDetailType } from '../contract/types';
import Validator from './Validator';

export type GetBenefitGroupDetailsRequestDataType = {
  benefitGroupId: string;
};

type GetBenefitGroupDetailsApiRequestDataType = {
  benefitGroupId: string;
};

type GetBenefitGroupDetailsApiResponseDataType = {
  results: BenefitGroupDetailType[];
  count: number;
};

export type GetBenefitGroupDetailsResponseDataType = {
  results: BenefitGroupDetailType[];
  count: number;
};

export default class GetBenefitGroupDetailsApiService extends Base<
  GetBenefitGroupDetailsRequestDataType,
  GetBenefitGroupDetailsApiRequestDataType,
  GetBenefitGroupDetailsApiResponseDataType,
  GetBenefitGroupDetailsResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.GET;
  }

  public get serviceEndpoint(): string {
    return `v2/client/benefit-configs`;
  }

  public requestKeyMap(): Record<
    keyof GetBenefitGroupDetailsRequestDataType,
    keyof GetBenefitGroupDetailsApiRequestDataType
  > {
    return {
      benefitGroupId: 'benefitGroupId',
    };
  }

  public responseKeyMap(): Record<
    keyof GetBenefitGroupDetailsApiResponseDataType,
    keyof GetBenefitGroupDetailsResponseDataType
  > {
    return {
      results: 'results',
      count: 'count',
    };
  }
}
