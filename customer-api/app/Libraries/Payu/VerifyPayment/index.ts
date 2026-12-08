import Utils from 'App/Utils/Utils';
import Base, { ResponseTypeEnum } from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { AxiosHeaders } from 'axios';
import { PayuApiCommandEnum } from '../contracts';

export type VerifyPaymentRequestDataType = {
  key: string;
  command: string;
  var1: string;
  hash: string;
};

export type PayuTransactionDetailType = {
  mihpayid?: string;
  requestId?: string;
  bankRefNum?: string;
  amt?: string;
  transactionAmount?: string;
  txnid?: string;
  additionalCharges?: string;
  productinfo?: string;
  firstname?: string;
  bankcode?: string;
  udf1?: string;
  udf2?: string;
  udf3?: string;
  udf4?: string;
  udf5?: string;
  field2?: string;
  field9?: string;
  errorCode?: string;
  addedon?: string;
  paymentSource?: string;
  cardType?: string;
  errorMessage?: string;
  netAmountDebit?: number | string;
  disc?: string;
  mode?: string;
  pgType?: string;
  cardNo?: string;
  status?: string;
  unmappedstatus?: string;
  merchantUtr?: string | null;
  settledAt?: string | null;
};

type VerifyPaymentApiResponseDataType = {
  status: number;
  msg: string;
  transaction_details?: Record<string, PayuTransactionDetailType>;
};

export type VerifyPaymentResponseDataType = {
  status: number;
  msg: string;
  transactionDetails?: Record<string, PayuTransactionDetailType>;
};

export default class VerifyPaymentApiService extends Base<
  VerifyPaymentRequestDataType,
  VerifyPaymentRequestDataType,
  VerifyPaymentApiResponseDataType,
  VerifyPaymentResponseDataType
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

  public get defaultRequestData(): Partial<VerifyPaymentRequestDataType> {
    return {
      command: PayuApiCommandEnum.VERIFY_PAYMENT,
    };
  }

  public requestKeyMap(): Record<keyof VerifyPaymentRequestDataType, keyof VerifyPaymentRequestDataType> {
    return {
      key: 'key',
      command: 'command',
      var1: 'var1',
      hash: 'hash',
    };
  }

  public responseKeyMap(): Record<keyof VerifyPaymentApiResponseDataType, keyof VerifyPaymentResponseDataType> {
    return {
      status: 'status',
      msg: 'msg',
      transaction_details: 'transactionDetails',
    };
  }

  public get apiHeaders(): AxiosHeaders {
    return {
      'Content-Type': 'application/x-www-form-urlencoded',
    } as unknown as AxiosHeaders;
  }

  public getResponseFormatType(): ResponseTypeEnum {
    return ResponseTypeEnum.JSON;
  }

  public processResponseAfterTranspose(
    data: Partial<VerifyPaymentResponseDataType>,
  ): Partial<VerifyPaymentResponseDataType> {
    if (!data.transactionDetails) {
      return data;
    }

    const transactionDetails = Object.entries(data.transactionDetails).reduce(
      (result, [txnId, details]) => {
        result[txnId] = Utils.toCamelCase(details as Record<string, unknown>) as PayuTransactionDetailType;
        return result;
      },
      {} as Record<string, PayuTransactionDetailType>,
    );

    return {
      ...data,
      transactionDetails,
    };
  }
}
