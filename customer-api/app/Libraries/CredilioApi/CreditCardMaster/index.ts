import _ from 'lodash';
import Base from 'App/Libraries/CredilioApi/Base';
import Validator from 'App/Libraries/CredilioApi/CreditCardMaster/Validator';
import { RecommendationResponseType } from 'App/Libraries/CredilioApi/Recommendation';

export type GetCreditCardMasterRequestType = {
  list: string[];
};

export default class CreditCardMasterApiService extends Base<
  GetCreditCardMasterRequestType,
  RecommendationResponseType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/master';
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
