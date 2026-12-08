import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { CreditCardMasterType, NotRecommendedListType } from 'Contracts/types/CreditCard';
import { CredilioApiResponseType } from '../contracts/types/core';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';
import { NovioTrackingDataType } from 'Contracts/types/NovioTracking';

export type RecommendationRequestType = {
  pan?: string;
  mobile: number;
  pincode?: number;
  netMonthlySalary?: number;
  annualIncome?: number;
  employmentType?: CustomerEmploymentTypeEnum;
  cardId?: string;
  source?: string;
};

export type RecommendationDataType = Partial<NovioTrackingDataType> & {
  creditCards?: CreditCardMasterType[];
  noOfCards?: number;
  notRecommendedList?: NotRecommendedListType;
};

export type RecommendationResponseType = CredilioApiResponseType<RecommendationDataType>;

export default class RecommendationService extends Base<RecommendationRequestType, RecommendationResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/recommendation';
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
