import { IobLeadRequestType, IobLeadResponseType } from 'Contracts/types/Iob';
import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';

export default class IobLeadService extends Base<IobLeadRequestType, IobLeadResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/iob/lead/new';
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
