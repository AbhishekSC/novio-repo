import Utils from 'App/Utils/Utils';
import Base, { ResponseTypeEnum } from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { AxiosHeaders } from 'axios';

export type OrderConfirmationRequestDataType = {
  merchantId: string;
  merchantTransactionId: string;
  privateKey: string;
  checksum: string;
};

type OrderConfirmationApiRequestDataType = {
  merchant_id: string;
  merchant_txn_id: string;
  private_key: string;
  checksum: string;
  amount: string;
  processor_id: string;
};

type OrderConfirmationApiResponseDataType = {
  TRANSACTIONSTATUS: string;
  MESSAGE: string;
  APTRANSACTIONID: string;
  TRANSACTIONID: string;
  AMOUNT: string;
  ap_SecureHash: string;
  AP_SECUREHASH: string;
  CUSTOMVAR: string;
  CARDCOUNTRY: string;
  CHMOD: string;
  CONVERSIONRATE: string;
  BANKNAME: string;
  CARDISSUER: string;
  CARDTYPE: string;
  CUSTOMER: string;
  CUSTOMEREMAIL: string;
  CUSTOMERPHONE: string;
  CURRENCYCODE: string;
  RISK: string;
  TRANSACTIONTYPE: string;
  TRANSACTIONTIME: string;
  CARD_NUMBER?: string;
  TRANSACTIONPAYMENTSTATUS: string;
  MERCHANT_NAME: string;
  WALLETBALANCE: string;
  SURCHARGE: string;
  SETTLEMENT_DATE: string;
  BILLEDAMOUNT: string;
  TRANSACTIONREASON: string;
  RRN: string;
  CUSTOMERVPA?: string;
  UTRNO?: string;
};

export type OrderConfirmationResponseDataType = {
  TRANSACTIONSTATUS: string;
  MESSAGE: string;
  APTRANSACTIONID: number;
  TRANSACTIONID: string;
  AMOUNT: string;
  ap_SecureHash: string;
  AP_SECUREHASH: string;
  CUSTOMVAR: string;
  CARDCOUNTRY: string;
  CHMOD: string;
  CONVERSIONRATE: string;
  BANKNAME: string;
  CARDISSUER: string;
  CARDTYPE: string;
  CUSTOMER: string;
  CUSTOMEREMAIL: string;
  CUSTOMERPHONE: string;
  CURRENCYCODE: string;
  RISK: string;
  TRANSACTIONTYPE: string;
  TRANSACTIONTIME: string;
  CARD_NUMBER?: string;
  TRANSACTIONPAYMENTSTATUS: string;
  MERCHANT_NAME: string;
  WALLETBALANCE: string;
  SURCHARGE: string;
  SETTLEMENT_DATE: string;
  BILLEDAMOUNT: string;
  TRANSACTIONREASON: string;
  RRN: string;
  CUSTOMERVPA?: string;
  UTRNO?: string;
};

export default class OrderConfirmationApiService extends Base<
  OrderConfirmationRequestDataType,
  OrderConfirmationApiRequestDataType,
  OrderConfirmationApiResponseDataType,
  OrderConfirmationResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.POST;
  }

  public get apiEndpointUrl(): string {
    return Utils.isProduction()
      ? 'https://kraken.airpay.co.in/airpay/order/verify.php'
      : 'https://kraken.airpay.co.in/airpay/order/verify.php';
  }

  public requestKeyMap(): Record<keyof OrderConfirmationRequestDataType, keyof OrderConfirmationApiRequestDataType> {
    return {
      merchantId: 'merchant_id',
      merchantTransactionId: 'merchant_txn_id',
      privateKey: 'private_key',
      checksum: 'checksum',
    };
  }

  public responseKeyMap(): Record<keyof OrderConfirmationApiResponseDataType, keyof OrderConfirmationResponseDataType> {
    return {
      TRANSACTIONSTATUS: 'TRANSACTIONSTATUS',
      MESSAGE: 'MESSAGE',
      APTRANSACTIONID: 'APTRANSACTIONID',
      TRANSACTIONID: 'TRANSACTIONID',
      AMOUNT: 'AMOUNT',
      ap_SecureHash: 'ap_SecureHash',
      AP_SECUREHASH: 'AP_SECUREHASH',
      CUSTOMVAR: 'CUSTOMVAR',
      CARDCOUNTRY: 'CARDCOUNTRY',
      CHMOD: 'CHMOD',
      CONVERSIONRATE: 'CONVERSIONRATE',
      BANKNAME: 'BANKNAME',
      CARDISSUER: 'CARDISSUER',
      CARDTYPE: 'CARDTYPE',
      CUSTOMER: 'CUSTOMER',
      CUSTOMEREMAIL: 'CUSTOMEREMAIL',
      CUSTOMERPHONE: 'CUSTOMERPHONE',
      CURRENCYCODE: 'CURRENCYCODE',
      RISK: 'RISK',
      TRANSACTIONTYPE: 'TRANSACTIONTYPE',
      TRANSACTIONTIME: 'TRANSACTIONTIME',
      CARD_NUMBER: 'CARD_NUMBER',
      TRANSACTIONPAYMENTSTATUS: 'TRANSACTIONPAYMENTSTATUS',
      MERCHANT_NAME: 'MERCHANT_NAME',
      WALLETBALANCE: 'WALLETBALANCE',
      SURCHARGE: 'SURCHARGE',
      SETTLEMENT_DATE: 'SETTLEMENT_DATE',
      BILLEDAMOUNT: 'BILLEDAMOUNT',
      TRANSACTIONREASON: 'TRANSACTIONREASON',
      RRN: 'RRN',
      CUSTOMERVPA: 'CUSTOMERVPA',
      UTRNO: 'UTRNO',
    };
  }

  public get apiHeaders(): AxiosHeaders {
    return {
      'Content-Type': 'application/x-www-form-urlencoded',
    } as unknown as AxiosHeaders;
  }

  public getResponseFormatType(): ResponseTypeEnum {
    return ResponseTypeEnum.XML;
  }

  public transposeRequest(
    data: Partial<OrderConfirmationRequestDataType>,
  ): Partial<OrderConfirmationApiRequestDataType> {
    return Utils.toSnakeCase(data);
  }
}
