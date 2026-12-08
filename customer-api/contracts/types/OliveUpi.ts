import {
  OliveUpiTransactionSubTypeEnum,
  OliveUpiWebhookLogApiTypeEnum,
  OliveUpiWebhookLogStatusEnum,
  OliveUpiWebhookLogTransactionTypeEnum,
} from 'Contracts/enums/OliveUpi';

export type AdminCustomerUpiDetailsResponseType = {
  registered: boolean;
  enabled: boolean;
  activated: boolean;
  successfulPaymentCount?: number;
};

export type OliveUpiResponseParamsType = {
  handler: string;
  baseUrl: string;
  sslKey: string;
  env: string;
  debug: boolean;
  sslEnable: boolean;
};
export type InitiateOliveUpiResponseType = {
  success: boolean;
  data: {
    merchantId: string;
    merchantChannelId: string;
    subMerchantId: string;
    merchantMccCode: string;
    uniqueCustomerId: string;
    timestamp: string;
    uniqueTransactionId: string;
    mobileNumber: string;
    merchantChecksum: string;
    customerName: string;
    merchantAuthToken: string;
    customerEmail?: string;
    config: OliveUpiResponseParamsType & { appId: string };
  };
};

export type OliveUpiComplaintInfoType = {
  adjCode: string;
  adjFlag: string;
  adjRemarks: string;
  complaintResolved: string;
};

export type OliveUpiMandateType = {
  umn: string;
  initiatedBy: 'PAYER' | 'PAYEE' | string;
  mandateType: string;
  rulevalue: string;
  ruletype: string;
  mandateName: string;
  reccurencePattren: string;
  validityStart: string;
  validityEnd: string;
  amountrule: string;
  amountrulevalue: string;
  blockfund: string;
  sharetopayee: string;
  seqNum: string;
};

export type OliveUpiCustomerOnboardingWebhookPayloadType = {
  name: string;
  mobilenumber: string;
  accountnumber: string;
  partnerCustId: string;
  ifsc: string;
  vpa: string;
  bankname: string;
  timeStamp: string;
  acType: string;
};

export type OliveUpiProfileVpaWebhookPayloadType = {
  profileVpa: string;
  mobileNumber: string;
  partnerCustId: string;
  accountNumber: string;
  ifsc: string;
  actype: string;
  vpa: string;
  name: string;
};

export type OliveUpiPayeeInfoType = {
  name: string;
  mobilenumber: string;
  accountnumber: string;
  vpa: string;
  accounttype: 'SAVINGS' | 'BANKWALLET' | string;
  ifsc: string;
  code: string;
};

export type OliveUpiPayerInfoType = {
  name: string;
  mobilenumber: string;
  accountnumber: string;
  vpa: string;
  accounttype: 'SAVINGS' | 'BANKWALLET' | string;
  ifsc: string;
  code: string;
};

export type OliveUpiActionWebhookPayloadType = {
  code: string;
  partnerCustId: string;
  msg: OliveUpiWebhookLogStatusEnum | string;
  result: OliveUpiWebhookLogStatusEnum;
  txnId: string;
  tranType: OliveUpiWebhookLogTransactionTypeEnum;
  api: OliveUpiWebhookLogApiTypeEnum | string;
  subType: OliveUpiTransactionSubTypeEnum | string;
  rrn: string;
  orderId: string;
  amount: string;
  initmode: string;
  purpose: string;
  prodType: 'UPI' | string;
  remarks: string;
  payerInfo: OliveUpiPayerInfoType;
  payeeInfo: OliveUpiPayeeInfoType;
  complaintInfo?: OliveUpiComplaintInfoType;
  mandateInfo?: OliveUpiMandateType;
  refUrl: string;
  timeStamp: Date | string;
  expiryTime: string;
};

export type OliveUpiWebhookPayloadType =
  | OliveUpiActionWebhookPayloadType
  | OliveUpiCustomerOnboardingWebhookPayloadType
  | OliveUpiProfileVpaWebhookPayloadType;

export type OliveUpiWebhookEncryptedPayloadType = Record<'txnId' | 'data', string>;
