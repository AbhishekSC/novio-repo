import axios, { AxiosResponse } from 'axios';
import { randomUUID } from 'crypto';
import Base from '../Base';
import Validator from './Validator';
import { HubbleVoucherType } from '../CreateOrder';

export type GetOrderByReferenceRequestDataType = {
  referenceId: string;
};

type GetOrderByReferenceApiRequestDataType = {
  referenceId: string;
};

type GetOrderByReferenceApiResponseType = {
  id: string;
  referenceId: string;
  status: string;
  vouchers: HubbleVoucherType[];
  failureReason: string | null;
};

export type GetOrderByReferenceResponseType = {
  id: string;
  referenceId: string;
  status: string;
  vouchers: HubbleVoucherType[];
  failureReason: string | null;
};

export default class GetOrderByReference extends Base<
  GetOrderByReferenceRequestDataType,
  GetOrderByReferenceApiRequestDataType,
  GetOrderByReferenceApiResponseType,
  GetOrderByReferenceResponseType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<
    keyof GetOrderByReferenceRequestDataType,
    keyof GetOrderByReferenceApiRequestDataType
  > {
    return {
      referenceId: 'referenceId',
    };
  }

  public responseKeyMap(): Record<keyof GetOrderByReferenceApiResponseType, keyof GetOrderByReferenceResponseType> {
    return {
      id: 'id',
      referenceId: 'referenceId',
      status: 'status',
      vouchers: 'vouchers',
      failureReason: 'failureReason',
    };
  }

  public get serviceEndpoint(): string {
    return 'v1/partners/orders/by-reference';
  }

  public async postQuery(data: string, authToken?: string): Promise<{ response: AxiosResponse; xRequestId: string }> {
    const xRequestId = randomUUID();
    try {
      const { referenceId } = JSON.parse(data);
      const url = `${this.apiEndpointUrl}/${referenceId}`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-REQUEST-ID': xRequestId,
      };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      const response = await axios.get(url, { headers, timeout: this.timeout });
      return { response, xRequestId };
    } catch (error) {
      return { response: error.response, xRequestId };
    }
  }
}
