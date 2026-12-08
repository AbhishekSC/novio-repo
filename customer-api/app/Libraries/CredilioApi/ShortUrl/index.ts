import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';

type ShortUrlRequestDataType = {
  originalUrl: number;
};

export type ShorturlResponseDataType = {
  success: boolean;
  message?: string;
  data?: ShortUrlDetailsType;
};

export type ShortUrlDetailsType = {
  originalUrl: number;
  shortUrl: string;
};

export default class ShortUrlService extends Base<ShortUrlRequestDataType, ShorturlResponseDataType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/short-url/generate';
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
