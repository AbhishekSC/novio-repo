import axios, { type AxiosResponse } from 'axios';
import CommonHelper from '#helpers/common';
import Base from '#libraries/edenred/base';

export enum EdenredVoucherDistributionMode {
  MANUAL = 'MANUAL',
}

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

type VoucherApiResponseType = VoucherResponseType;

// Faithful port of customer-api's App/Libraries/Edenred/Voucher — request
// validation (AdonisJS-v5 schema.create()) dropped since callers here build
// well-typed payloads already; every real request/response shape and the
// vendor-facing HTTP mechanics are unchanged.
export default class EdenredVoucher extends Base<
  VoucherRequestDataType,
  VoucherApiRequestDataType,
  VoucherApiResponseType,
  VoucherResponseType
> {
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
    return CommonHelper.isProduction()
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

  public async postQuery(
    data: string,
    headers: Record<string, string>,
    authToken?: string,
  ): Promise<AxiosResponse | undefined> {
    const { products, ...requestPayload } = JSON.parse(data);
    const url = `${this.apiEndpointUrl}/products/${products}/vouchers/actions/request`;
    try {
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      return await axios.create({ timeout: 25000 }).post(url, JSON.stringify(requestPayload), {
        headers: { ...headers, 'Content-Type': this.serviceHeaderContentType },
      });
    } catch (error: any) {
      return error.response;
    }
  }
}
