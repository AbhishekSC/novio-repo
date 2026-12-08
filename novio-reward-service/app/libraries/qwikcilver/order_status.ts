/* eslint-disable @typescript-eslint/no-explicit-any */
import axios, { type AxiosResponse } from 'axios';
import { DateTime } from 'luxon';
import Base from '#libraries/qwikcilver/base';

export type OrderStatusRequestDataType = {
  referenceNo: string;
};

type OrderStatusApiRequestDataType = {
  referenceNo: string;
};

type OrderStatusApiResponseType = {
  status: string;
  statusLabel: string;
  statusImage: null | string;
  statusLevel: null | string;
  orderId: string;
  refno: string;
  cancel: {
    allowed: boolean;
    allowedWithIn: number;
  };
};

export type OrderStatusResponseType = {
  status: string;
  statusLabel: string;
  statusImage: null | string;
  statusLevel: null | string;
  orderId: string;
  referenceNo: string;
  cancel: {
    allowed: boolean;
    allowedWithIn: number;
  };
};

export default class OrderStatus extends Base<
  OrderStatusRequestDataType,
  OrderStatusApiRequestDataType,
  OrderStatusApiResponseType,
  OrderStatusResponseType
> {
  public requestKeyMap(): Record<keyof OrderStatusRequestDataType, keyof OrderStatusApiRequestDataType> {
    return {
      referenceNo: 'referenceNo',
    };
  }

  public responseKeyMap(): Record<keyof OrderStatusApiResponseType, keyof OrderStatusResponseType> {
    return {
      status: 'status',
      statusLabel: 'statusLabel',
      statusImage: 'statusImage',
      statusLevel: 'statusLevel',
      orderId: 'orderId',
      refno: 'referenceNo',
      cancel: 'cancel',
    };
  }

  public get serviceEndpoint(): string {
    return 'rest/v3/order';
  }

  public get isSignatureRequired(): boolean {
    return true;
  }

  public get isCreatedAtClientRequired(): boolean {
    return true;
  }

  public async postQuery(data: string, authToken?: string): Promise<AxiosResponse | undefined> {
    try {
      const { referenceNo } = JSON.parse(data);
      const url = `${this.apiEndpointUrl}/${referenceNo}/status`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      if (this.isCreatedAtClientRequired) {
        headers['dateAtClient'] = DateTime.now().toISO() || '';
      }
      if (this.isSignatureRequired) {
        headers['signature'] = this.generateSignature('GET', url);
      }
      return await axios.get(url, { headers, timeout: 30000 });
    } catch (error: any) {
      return error.response;
    }
  }
}
