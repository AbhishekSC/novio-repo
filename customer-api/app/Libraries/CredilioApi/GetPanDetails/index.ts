import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';
import { SignzyResponse } from 'App/Libraries/Signzy/Base';
import { CredilioApiResponseType } from '../contracts/types/core';

export type GetPanDetailsRequestDataType = {
  pan: string;
};

export type PanDetailsDataType = {
  id: number;
  pan: string;
  identityResponse: Record<string, unknown>;
  panResponse: SignzyResponse;
};

export type GetPanDetailsResponseDataType = CredilioApiResponseType<PanDetailsDataType>;

export default class GetPanDetailService extends Base<GetPanDetailsRequestDataType, GetPanDetailsResponseDataType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/pan-detail';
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
