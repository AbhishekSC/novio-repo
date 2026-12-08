import axios, { AxiosResponse } from 'axios';
import Base from '../Base';
import Validator from './Validator';
import Utils from 'App/Utils/Utils';
import { EdenredVoucherDistributionMode } from 'Contracts/enums/Vouchers';

export type VoucherRequestDataType = {
  products: string;
  manualQuantity?: number;
  distributionMode?: string;
  orderDetails: {
    order_number: string;
  };
};
type VoucherApiRequestDataType = {
  products: string;
  manual_quantity: number;
  distribution_mode: string;
  order_details: {
    order_number: string;
  };
};

export type VoucherResponseType = {
  meta: {
    status: string;
  };
  data: [
    {
      voucher_ref: string;
      voucher_settlement_ref: string;
      voucher_name: string;
      status: string;
      expiration_date: string;
      pin_code?: number;
      display_codes: [];
    },
  ];
};

type VoucherApiResponseType = {
  meta: {
    status: string;
  };
  data: [
    {
      voucher_ref: string;
      voucher_settlement_ref: string;
      voucher_name: string;
      status: string;
      expiration_date: string;
      pin_code?: number;

      display_codes: [];
    },
  ];
};

export default class EdenredVoucher extends Base<
  VoucherRequestDataType,
  VoucherApiRequestDataType,
  VoucherApiResponseType,
  VoucherResponseType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof VoucherRequestDataType, keyof VoucherApiRequestDataType> {
    return {
      products: 'products',
      manualQuantity: 'manual_quantity',
      distributionMode: 'distribution_mode',
      orderDetails: 'order_details',
    };
  }

  public responseKeyMap(): Record<keyof VoucherApiResponseType, keyof VoucherResponseType> {
    return {
      meta: 'meta',
      data: 'data',
    };
  }

  public get apiBaseUrl(): string {
    return Utils.isProduction()
      ? 'https://voucher-mgt.ap.edenred.io/v1'
      : 'https://xp-voucher-mgt-stg-sg-v1.sg-s1.cloudhub.io';
  }

  public get defaultRequestData(): Partial<VoucherRequestDataType> {
    return {
      manualQuantity: 1,
      distributionMode: EdenredVoucherDistributionMode.MANUAL,
    };
  }

  public get serviceEndpoint(): string {
    return `api/catalogs/ETX_001/product_assets/${this.productAssetsOrderNumber}`;
  }

  public get serviceHeaderContentType(): string {
    return 'application/json';
  }

  public postQuery(data: string, headers: Record<string, string>, authToken?: string): Promise<AxiosResponse> {
    const { products, ...requestPayload } = JSON.parse(data);
    const url = `${this.apiEndpointUrl}/products/${products}/vouchers/actions/request`;
    try {
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      return axios.create({ timeout: 25000 }).post(url, JSON.stringify(requestPayload), {
        headers: { ...headers, 'Content-Type': this.serviceHeaderContentType },
      });
    } catch (error) {
      return error.response;
    }
  }
}
