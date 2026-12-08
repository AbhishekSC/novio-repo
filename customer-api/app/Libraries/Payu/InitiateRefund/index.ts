import Utils from 'App/Utils/Utils';
import Base, { ResponseTypeEnum } from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { AxiosHeaders } from 'axios';
import { PayuApiCommandEnum } from '../contracts';

export type InitiateRefundRequestDataType = {
  key: string;
  command: string;
  var1: string;
  var2: string;
  var3: string;
  hash: string;
  var5?: string;
};

type InitiateRefundApiResponseDataType = {
  status: number;
  msg: string;
  request_id?: string;
  txn_update_id?: string;
  bank_ref_num?: string;
  mihpayid?: string;
  error_code?: string;
};

export type InitiateRefundResponseDataType = {
  status: number;
  msg: string;
  requestId?: string;
  txnUpdateId?: string;
  bankRefNum?: string;
  mihpayid?: string;
  errorCode?: string;
};

export default class InitiateRefundApiService extends Base<
  InitiateRefundRequestDataType,
  InitiateRefundRequestDataType,
  InitiateRefundApiResponseDataType,
  InitiateRefundResponseDataType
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

  public get defaultRequestData(): Partial<InitiateRefundRequestDataType> {
    return {
      command: PayuApiCommandEnum.CANCEL_REFUND_TRANSACTION,
    };
  }

  public requestKeyMap(): Record<keyof InitiateRefundRequestDataType, keyof InitiateRefundRequestDataType> {
    return {
      key: 'key',
      command: 'command',
      var1: 'var1',
      var2: 'var2',
      var3: 'var3',
      hash: 'hash',
      var5: 'var5',
    };
  }

  public responseKeyMap(): Record<keyof InitiateRefundApiResponseDataType, keyof InitiateRefundResponseDataType> {
    return {
      status: 'status',
      msg: 'msg',
      request_id: 'requestId',
      txn_update_id: 'txnUpdateId',
      bank_ref_num: 'bankRefNum',
      mihpayid: 'mihpayid',
      error_code: 'errorCode',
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
