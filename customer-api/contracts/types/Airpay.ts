import Customer from 'App/Models/Customer';
import VoucherMaster from 'App/Models/VoucherMaster';
import { ValuePackType } from './ValuePack';
import { AirpayChmodEnum, AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import NovioScorePlan from 'App/Models/NovioScorePlan';

export type AirpayInitiateTransactionDataType = {
  buyerEmail?: string;
  buyerPhone?: string;
  buyerFirstName: string;
  buyerLastName: string;
  buyerAddress?: string;
  buyerCity?: string;
  buyerState?: string;
  buyerCountry?: string;
  buyerPinCode?: string;
  chmod?: string;
  amount: string;
  orderid: string;
  currency: string;
  isocurrency: string;
};

export type InitiateAirpayTransactionResponseType = {
  merchantId: string;
  data: AirpayInitiateTransactionDataType;
  privateKey: string;
  checksum: string;
  protoDomain: string;
  successUrl: string;
  failureUrl: string;
};

export type AirpayTransactionCallbackApiResponseType = {
  MERCID: number;
  APTRANSACTIONID: number;
  AMOUNT: number;
  TRANSACTIONSTATUS: string;
  MERCHANT_NAME: string;
  WALLETBALANCE: number;
  SURCHARGE: number;
  BILLEDAMOUNT: number;
  TERMINALID: number;
  POSENTRYMODE: number;
  CC_EXPIRY: number;
  AUTHCODE: number;
  TOKEN: string;
  CARDUNIQUECODE: string;
  REASON: string;
  TRANSACTIONREASON: string;
  CUSTOMERBANKBAL: string;
  CARDCOUNTRY: string;
  CONVERSIONRATE: number;
  MESSAGE: string;
  CUSTOMERVPA: string;
  ap_SecureHash: string;
  TRANSACTIONID: number;
  CUSTOMVAR: string;
  CHMOD: string;
  BANKNAME: string;
  CARDISSUER: string;
  CUSTOMER: string;
  CUSTOMEREMAIL: string;
  CUSTOMERPHONE: number;
  CURRENCYCODE: number;
  RISK: number;
  TRANSACTIONTYPE: number;
  TRANSACTIONPAYMENTSTATUS: string;
  CARD_NUMBER: string;
  CARDTYPE: string;
  EMITENURE: number;
  TRANSACTIONTIME: string;
  RRN: string;
  UTRNO?: string;
};

export type InitiateAirpayDataType = {
  customer: Customer;
  productType: AirpayTransactionProductTypeEnum;
  valuePack?: ValuePackType;
  voucher?: ModelAttributes<VoucherMaster>;
  novioScorePlan?: ModelAttributes<NovioScorePlan>;
  bookingTransaction?: {
    id: number;
    amount: number;
  };
  chmod?: AirpayChmodEnum;
};
