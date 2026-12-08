// Common Transaction Info Type
export type IobTransactionInfoType = {
  pan: string;
  procCode?: string;
  transmDateTime?: string;
  stan: string;
  localTransTime?: string;
  localDate?: string;
  acqId?: string;
  rrn: string;
  responseCode?: string;
  responseMessage?: string;
  caTid?: string;
  caId?: string;
  caTa?: string;
};

// PAN Validation Types
export type IobPanInputDataType = {
  pan: string;
  name: string;
  fathername: string;
  dob: string;
};

export type IobPanOutputDataType = {
  pan: string;
  pan_status: string;
  name: string;
  fathername: string;
  dob: string;
  seeding_status: string;
};

// Aadhaar OTP Types
export type IobAadhaarOtpOptsType = {
  ch: string;
};

export type IobAadhaarOtpRequestType = {
  uid: string;
  txn: string;
  type: string;
  Opts: IobAadhaarOtpOptsType;
};

export type IobAadhaarOtpResponseType = {
  txn: string;
  code: string;
  info: string;
  ts: string;
  ret: string;
};

// Aadhaar EKYC Types
export type IobAadhaarPoiType = {
  dob: string;
  gender: string;
  name: string;
};

export type IobAadhaarPoaType = {
  co: string;
  country: string;
  dist: string;
  house: string;
  pc: string;
  state: string;
  street: string;
  vtc: string;
};

export type IobAadhaarLDataType = {
  co: string;
  country: string;
  dist: string;
  house: string;
  lang: string;
  name: string;
  pc: string;
  state: string;
  street: string;
  vtc: string;
};

export type IobAadhaarUidDataType = {
  tkn: string;
  uid: string;
  Poi: IobAadhaarPoiType;
  Poa: IobAadhaarPoaType;
  LData: IobAadhaarLDataType;
  Pht: string;
};

export type IobAadhaarKycResType = {
  code: string;
  ret: string;
  ts: string;
  ttl: string;
  txn: string;
  Rar: string;
  UidData: IobAadhaarUidDataType;
  Signature: Record<string, unknown>;
};

// Callback Response Type
export type IobCallbackResponseType = {
  responseCode: string;
  responseMessage: string;
  transactionId: string;
};
