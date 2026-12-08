import { randomUUID } from 'node:crypto';
import axios, { type AxiosResponse } from 'axios';
import Base from '#libraries/hubble/base';
import { type HubbleVoucherType } from '#libraries/hubble/create_order';

export type GetOrderStatusRequestDataType = {
  orderId: string;
};

type GetOrderStatusApiRequestDataType = {
  orderId: string;
};

type GetOrderStatusApiResponseType = {
  id: string;
  referenceId: string;
  status: string;
  vouchers: HubbleVoucherType[];
  failureReason: string | null;
};

export type GetOrderStatusResponseType = {
  id: string;
  referenceId: string;
  status: string;
  vouchers: HubbleVoucherType[];
  failureReason: string | null;
};

export default class GetOrderStatus extends Base<
  GetOrderStatusRequestDataType,
  GetOrderStatusApiRequestDataType,
  GetOrderStatusApiResponseType,
  GetOrderStatusResponseType
> {
  public requestKeyMap(): Record<keyof GetOrderStatusRequestDataType, keyof GetOrderStatusApiRequestDataType> {
    return {
      orderId: 'orderId',
    };
  }

  public responseKeyMap(): Record<keyof GetOrderStatusApiResponseType, keyof GetOrderStatusResponseType> {
    return {
      id: 'id',
      referenceId: 'referenceId',
      status: 'status',
      vouchers: 'vouchers',
      failureReason: 'failureReason',
    };
  }

  public get serviceEndpoint(): string {
    return 'v1/partners/orders';
  }

  public async postQuery(
    data: string,
    authToken?: string,
  ): Promise<{ response: AxiosResponse | undefined; xRequestId: string }> {
    const xRequestId = randomUUID();
    try {
      const { orderId } = JSON.parse(data);
      const url = `${this.apiEndpointUrl}/${orderId}`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-REQUEST-ID': xRequestId,
      };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      const response = await axios.get(url, { headers, timeout: this.timeout });
      return { response, xRequestId };
    } catch (error: any) {
      return { response: error.response, xRequestId };
    }
  }
}
