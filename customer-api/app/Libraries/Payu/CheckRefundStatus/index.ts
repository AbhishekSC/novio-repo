import Utils from 'App/Utils/Utils';
import Base, { ResponseTypeEnum } from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { AxiosHeaders } from 'axios';
import { PayuApiCommandEnum } from '../contracts';

export type CheckRefundStatusRequestDataType = {
  key: string;
  command: string;
  var1: string;
  hash: string;
};

export type CheckRefundStatusTransactionDetailType = {
  mihpayid?: string;
  bank_ref_num?: string;
  request_id?: string;
  amt?: string;
  mode?: string;
  action?: string;
  token?: string;
  status?: string;
  bank_arn?: string | null;
  settlement_id?: string | null;
  amount_settled?: string | null;
  UTR_no?: string | null;
  value_date?: string | null;
  refund_mode?: string;
  [key: string]: unknown;
};

type CheckRefundStatusApiResponseDataType = {
  status: number;
  msg?: string;
  transaction_details?: Record<string, Record<string, CheckRefundStatusTransactionDetailType> | string>;
};

export type CheckRefundStatusResponseDataType = {
  status: number;
  msg?: string;
  transactionDetails?: Record<string, Record<string, CheckRefundStatusTransactionDetailType> | string>;
};

export default class CheckRefundStatusApiService extends Base<
  CheckRefundStatusRequestDataType,
  CheckRefundStatusRequestDataType,
  CheckRefundStatusApiResponseDataType,
  CheckRefundStatusResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.POST;
  }

  public get apiEndpointUrl(): string {
    return Utils.isProduction()
      ? 'https://info.payu.in/merchant/postservice.php?form=2'
      : 'https://test.payu.in/merchant/postservice.php?form=2';
  }

  public get defaultRequestData(): Partial<CheckRefundStatusRequestDataType> {
    return {
      command: PayuApiCommandEnum.CHECK_ACTION_STATUS,
    };
  }

  public requestKeyMap(): Record<keyof CheckRefundStatusRequestDataType, keyof CheckRefundStatusRequestDataType> {
    return {
      key: 'key',
      command: 'command',
      var1: 'var1',
      hash: 'hash',
    };
  }

  public responseKeyMap(): Record<keyof CheckRefundStatusApiResponseDataType, keyof CheckRefundStatusResponseDataType> {
    return {
      status: 'status',
      msg: 'msg',
      transaction_details: 'transactionDetails',
    };
  }

  public get apiHeaders(): AxiosHeaders {
    return {
      'Content-Type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
    } as unknown as AxiosHeaders;
  }

  public getResponseFormatType(): ResponseTypeEnum {
    return ResponseTypeEnum.JSON;
  }
}
