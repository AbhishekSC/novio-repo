import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';

export type BenefitGroupUserMappingRequestDataType = {
  userId: string;
  benefitGroupId: string;
};

type BenefitGroupUserMappingApiRequestDataType = {
  userId: string;
  benefitGroupId: string;
};

type BenefitGroupUserMappingApiResponseDataType = {
  status: string;
  message: string;
};

export type BenefitGroupUserMappingResponseDataType = {
  status: string;
  message: string;
};

export default class BenefitGroupUserMappingApiService extends Base<
  BenefitGroupUserMappingRequestDataType,
  BenefitGroupUserMappingApiRequestDataType,
  BenefitGroupUserMappingApiResponseDataType,
  BenefitGroupUserMappingResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.POST;
  }

  public get serviceEndpoint(): string {
    return `client/assign-benefit-pack`;
  }

  public requestKeyMap(): Record<
    keyof BenefitGroupUserMappingRequestDataType,
    keyof BenefitGroupUserMappingApiRequestDataType
  > {
    return {
      userId: 'userId',
      benefitGroupId: 'benefitGroupId',
    };
  }

  public responseKeyMap(): Record<
    keyof BenefitGroupUserMappingApiResponseDataType,
    keyof BenefitGroupUserMappingResponseDataType
  > {
    return {
      status: 'status',
      message: 'message',
    };
  }
}
