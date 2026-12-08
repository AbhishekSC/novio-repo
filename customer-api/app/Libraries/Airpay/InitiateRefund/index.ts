import Utils from 'App/Utils/Utils';
import Base, { ResponseTypeEnum } from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';

export type InitiateRefundRequestDataType = {
  merchantId: string;
  privateKey: string;
  mode: string;
  checksum: string;
  transactions: { amount: string; processor_id: string }[];
  amount?: string;
  processorId?: string;
};

type InitiateRefundApiRequestDataType = {
  merchant_id: string;
  private_key: string;
  mode: string;
  checksum: string;
  transactions: { amount: string; processor_id: string }[];
  amount: string;
  processor_id: string;
};

type InitiateRefundApiResponseDataType = {
  mercid: string;
  mode: string;
  success: string;
  message: string;
  transactions?: {
    airpayid: string;
    success: string;
    amount: string;
    message: string;
    refundairpayid: string;
  }[];
};

export type InitiateRefundResponseDataType = {
  merchantId: string;
  mode: string;
  success: string;
  message: string;
  transactions?: {
    airpayid: string;
    success: string;
    amount: string;
    message: string;
    refundairpayid: string;
  }[];
};

export default class InitiateRefundApiService extends Base<
  InitiateRefundRequestDataType,
  InitiateRefundApiRequestDataType,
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
      ? 'https://kraken.airpay.co.in/airpay/api/refundtxn.php'
      : 'https://kraken.airpay.co.in/airpay/api/refundtxn.php';
  }

  public requestKeyMap(): Record<keyof InitiateRefundRequestDataType, keyof InitiateRefundApiRequestDataType> {
    return {
      merchantId: 'merchant_id',
      privateKey: 'private_key',
      mode: 'mode',
      checksum: 'checksum',
      transactions: 'transactions',
      amount: 'amount',
      processorId: 'processor_id',
    };
  }

  public responseKeyMap(): Record<keyof InitiateRefundApiResponseDataType, keyof InitiateRefundResponseDataType> {
    return {
      mercid: 'merchantId',
      mode: 'mode',
      success: 'success',
      message: 'message',
      transactions: 'transactions',
    };
  }

  public transposeRequest(data: Partial<InitiateRefundRequestDataType>): Partial<InitiateRefundApiRequestDataType> {
    return Utils.toSnakeCase(data);
  }

  public getResponseFormatType(): ResponseTypeEnum {
    return ResponseTypeEnum.JSON;
  }
}
