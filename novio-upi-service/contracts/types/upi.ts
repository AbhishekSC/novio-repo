import {
  type UpiTransactionSubTypeEnum,
  type UpiWebhookLogApiTypeEnum,
  type UpiWebhookLogStatusEnum,
  type UpiWebhookLogTransactionTypeEnum,
} from '#contracts/enums/upi';

export type UpiResponseParamsType = {
  handler: string;
  baseUrl: string;
  sslKey: string;
  env: string;
  debug: boolean;
  sslEnable: boolean;
};
export type InitiateUpiResponseType = {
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
    config: UpiResponseParamsType & { appId: string };
  };
};

export type UpiComplaintInfoType = {
  adjCode: string;
  adjFlag: string;
  adjRemarks: string;
  complaintResolved: string;
};

export type UpiMandateType = {
  umn: string;
  initiatedBy: string;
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

export type UpiCustomerOnboardingWebhookPayloadType = {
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

export type UpiProfileVpaWebhookPayloadType = {
  profileVpa: string;
  mobileNumber: string;
  partnerCustId: string;
  accountNumber: string;
  ifsc: string;
  actype: string;
  vpa: string;
  name: string;
};

export type UpiPayeeInfoType = {
  name: string;
  mobilenumber: string;
  accountnumber: string;
  vpa: string;
  accounttype: 'SAVINGS' | 'BANKWALLET';
  ifsc: string;
  code: string;
};

export type UpiPayerInfoType = {
  name: string;
  mobilenumber: string;
  accountnumber: string;
  vpa: string;
  accounttype: 'SAVINGS' | 'BANKWALLET';
  ifsc: string;
  code: string;
};

export type UpiActionWebhookPayloadType = {
  code: string;
  partnerCustId: string;
  msg: UpiWebhookLogStatusEnum | string;
  result: UpiWebhookLogStatusEnum;
  txnId: string;
  tranType: UpiWebhookLogTransactionTypeEnum;
  api: UpiWebhookLogApiTypeEnum | string;
  subType: UpiTransactionSubTypeEnum | string;
  rrn: string;
  orderId: string;
  amount: string;
  initmode: string;
  purpose: string;
  prodType: string;
  remarks: string;
  payerInfo: UpiPayerInfoType;
  payeeInfo: UpiPayeeInfoType;
  complaintInfo?: UpiComplaintInfoType;
  mandateInfo?: UpiMandateType;
  refUrl: string;
  timeStamp: Date | string;
  expiryTime: string;
};

export type UpiWebhookPayloadType =
  UpiActionWebhookPayloadType | UpiCustomerOnboardingWebhookPayloadType | UpiProfileVpaWebhookPayloadType;

export type UpiWebhookEncryptedPayloadType = Record<'txnId' | 'data', string>;
