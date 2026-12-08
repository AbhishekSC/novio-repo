import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

// Internal Request Data Type (what our application uses)
export type AadhaarEkycRequestDataType = {
  pan: string;
  stan: string;
  rrn: string;
  transactionId: string;
  otp: string;
};

// API Request Data Type (what IOB API expects)
type AadhaarEkycApiRequestDataType = {
  TransactionInfo: {
    Pan: string;
    Stan: string;
    RRN: string;
  };
  txn: string;
  otp: string;
};

// Address Type
export type AadhaarAddressType = {
  careOf: string;
  country: string;
  district: string;
  house: string;
  pincode: string;
  state: string;
  street: string;
  vtc: string;
};

// Local Language Data Type
export type AadhaarLocalDataType = {
  careOf: string;
  country: string;
  district: string;
  house: string;
  language: string;
  name: string;
  pincode: string;
  state: string;
  street: string;
  vtc: string;
};

// Internal Response Data Type (what our application uses)
export type AadhaarEkycResponseDataType = {
  // Transaction Info
  pan: string;
  procCode: string;
  transmDateTime: string;
  stan: string;
  localTransTime: string;
  localDate: string;
  acqId: string;
  rrn: string;
  responseCode: string;
  responseMessage: string;
  caTid: string;
  caId: string;
  caTa: string;
  // KYC Response
  kycCode: string;
  kycResult: string;
  kycTimestamp: string;
  kycTtl: string;
  kycTransactionId: string;
  kycRar: string;
  // UID Data
  token: string;
  aadhaarNumber: string;
  // Personal Info
  dateOfBirth: string;
  gender: string;
  name: string;
  // Address
  address: AadhaarAddressType;
  // Local Language Data
  localData: AadhaarLocalDataType;
  // Photo
  photo: string;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

// API Response Data Type (what IOB API returns)
type AadhaarEkycApiResponseDataType = {
  KycResponse: {
    TransactionInfo: {
      Pan: string;
      Proc_Code: string;
      Transm_Date_time: string;
      Stan: string;
      Local_Trans_Time: string;
      Local_date: string;
      AcqId: string;
      RRN: string;
      ResponseCode: string;
      ResponseMsg: string;
      CA_Tid: string;
      CA_ID: string;
      CA_TA: string;
    };
    Resp: {
      KycRes: {
        code: string;
        ret: string;
        ts: string;
        ttl: string;
        txn: string;
        Rar: string;
        UidData: {
          tkn: string;
          uid: string;
          Poi: {
            dob: string;
            gender: string;
            name: string;
          };
          Poa: {
            co: string;
            country: string;
            dist: string;
            house: string;
            pc: string;
            state: string;
            street: string;
            vtc: string;
          };
          LData: {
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
          Pht: string;
        };
        Signature: Record<string, unknown>;
      };
    };
  };
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class AadhaarEkycService extends Base<
  AadhaarEkycRequestDataType,
  AadhaarEkycApiRequestDataType,
  AadhaarEkycApiResponseDataType,
  AadhaarEkycResponseDataType
> {
  constructor() {
    super(Validator);
  }

  // Not used directly due to nested structure, but required by base class
  public requestKeyMap(): Record<keyof AadhaarEkycRequestDataType, keyof AadhaarEkycApiRequestDataType> {
    return {
      pan: 'TransactionInfo',
      stan: 'TransactionInfo',
      rrn: 'TransactionInfo',
      transactionId: 'txn',
      otp: 'otp',
    } as Record<keyof AadhaarEkycRequestDataType, keyof AadhaarEkycApiRequestDataType>;
  }

  // Not used directly due to nested structure, but required by base class
  public responseKeyMap(): Record<keyof AadhaarEkycApiResponseDataType, keyof AadhaarEkycResponseDataType> {
    return {
      KycResponse: 'responseCode',
      error: 'error',
      message: 'message',
      httpCode: 'httpCode',
      reasonCode: 'reasonCode',
    } as Record<keyof AadhaarEkycApiResponseDataType, keyof AadhaarEkycResponseDataType>;
  }

  /**
   * Token scope for Aadhaar Validation: "AadhaarValidation1"
   */
  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.AADHAAR_VALIDATION;
  }

  /**
   * Token endpoint for Aadhaar Validation
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.AADHAAR_VALIDATION;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.AADHAAR_VALIDATION_EKYC_TOKEN;
  }

  /**
   * API endpoint for Aadhaar EKYC Request
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.AADHAAR_EKYC_REQUEST;
  }

  // Transform request to IOB API format with nested structure
  public processRequestBeforeQuery(data: Partial<AadhaarEkycApiRequestDataType>): Record<string, unknown> {
    // Data comes as transposed, we need to access original input
    const originalData = data as unknown as AadhaarEkycRequestDataType;

    return {
      TransactionInfo: {
        Pan: originalData.pan,
        Stan: originalData.stan,
        RRN: originalData.rrn,
      },
      txn: originalData.transactionId,
      otp: originalData.otp,
    };
  }

  // Override transposeRequest to pass through original data
  public transposeRequest(data: Partial<AadhaarEkycRequestDataType>): Partial<AadhaarEkycApiRequestDataType> {
    return data as unknown as Partial<AadhaarEkycApiRequestDataType>;
  }

  // Transform IOB API response to internal format
  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as AadhaarEkycApiResponseDataType;
    const transactionInfo = apiResponse.KycResponse?.TransactionInfo;
    const kycRes = apiResponse.KycResponse?.Resp?.KycRes;
    const uidData = kycRes?.UidData;
    const poi = uidData?.Poi;
    const poa = uidData?.Poa;
    const lData = uidData?.LData;

    return {
      // Transaction Info
      pan: transactionInfo?.Pan || '',
      procCode: transactionInfo?.Proc_Code || '',
      transmDateTime: transactionInfo?.Transm_Date_time || '',
      stan: transactionInfo?.Stan || '',
      localTransTime: transactionInfo?.Local_Trans_Time || '',
      localDate: transactionInfo?.Local_date || '',
      acqId: transactionInfo?.AcqId || '',
      rrn: transactionInfo?.RRN || '',
      responseCode: transactionInfo?.ResponseCode || '',
      responseMessage: transactionInfo?.ResponseMsg || '',
      caTid: transactionInfo?.CA_Tid || '',
      caId: transactionInfo?.CA_ID || '',
      caTa: transactionInfo?.CA_TA || '',
      // KYC Response
      kycCode: kycRes?.code || '',
      kycResult: kycRes?.ret || '',
      kycTimestamp: kycRes?.ts || '',
      kycTtl: kycRes?.ttl || '',
      kycTransactionId: kycRes?.txn || '',
      kycRar: kycRes?.Rar || '',
      // UID Data
      token: uidData?.tkn || '',
      aadhaarNumber: uidData?.uid || '',
      // Personal Info
      dateOfBirth: poi?.dob || '',
      gender: poi?.gender || '',
      name: poi?.name || '',
      // Address
      address: {
        careOf: poa?.co || '',
        country: poa?.country || '',
        district: poa?.dist || '',
        house: poa?.house || '',
        pincode: poa?.pc || '',
        state: poa?.state || '',
        street: poa?.street || '',
        vtc: poa?.vtc || '',
      },
      // Local Language Data
      localData: {
        careOf: lData?.co || '',
        country: lData?.country || '',
        district: lData?.dist || '',
        house: lData?.house || '',
        language: lData?.lang || '',
        name: lData?.name || '',
        pincode: lData?.pc || '',
        state: lData?.state || '',
        street: lData?.street || '',
        vtc: lData?.vtc || '',
      },
      // Photo
      photo: uidData?.Pht || '',
      error: apiResponse.error,
      message: apiResponse.message,
      httpCode: apiResponse.httpCode,
      reasonCode: apiResponse.reasonCode,
    };
  }

  // Override transposeResponse since we already flattened in processResponseBeforeTranspose
  public transposeResponse(data: Record<string, unknown>): Partial<AadhaarEkycResponseDataType> {
    return data as Partial<AadhaarEkycResponseDataType>;
  }
}
