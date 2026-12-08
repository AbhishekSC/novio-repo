import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

// Aadhaar OTP Types
const AADHAAR_OTP_TYPE = 'A';
const AADHAAR_CHANNEL_SMS = '01';

// Internal Request Data Type (what our application uses)
export type AadhaarOtpRequestDataType = {
  pan: string;
  stan: string;
  rrn: string;
  aadhaarNumber: string;
  transactionId: string;
  type?: string;
  channel?: string;
};

// API Request Data Type (what IOB API expects)
type AadhaarOtpApiRequestDataType = {
  TransactionInfo: {
    Pan: string;
    Stan: string;
    RRN: string;
  };
  Otp: {
    uid: string;
    txn: string;
    type: string;
    Opts: {
      ch: string;
    };
  };
};

// Internal Response Data Type (what our application uses)
export type AadhaarOtpResponseDataType = {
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
  // OTP Response
  transactionId: string;
  otpCode: string;
  otpInfo: string;
  timestamp: string;
  result: string;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

// API Response Data Type (what IOB API returns)
type AadhaarOtpApiResponseDataType = {
  OtpResponse: {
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
    OtpRes: {
      txn: string;
      code: string;
      info: string;
      ts: string;
      ret: string;
    };
  };
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class AadhaarOtpService extends Base<
  AadhaarOtpRequestDataType,
  AadhaarOtpApiRequestDataType,
  AadhaarOtpApiResponseDataType,
  AadhaarOtpResponseDataType
> {
  constructor() {
    super(Validator);
  }

  // Not used directly due to nested structure, but required by base class
  public requestKeyMap(): Record<keyof AadhaarOtpRequestDataType, keyof AadhaarOtpApiRequestDataType> {
    return {
      pan: 'TransactionInfo',
      stan: 'TransactionInfo',
      rrn: 'TransactionInfo',
      aadhaarNumber: 'Otp',
      transactionId: 'Otp',
      type: 'Otp',
      channel: 'Otp',
    } as Record<keyof AadhaarOtpRequestDataType, keyof AadhaarOtpApiRequestDataType>;
  }

  // Not used directly due to nested structure, but required by base class
  public responseKeyMap(): Record<keyof AadhaarOtpApiResponseDataType, keyof AadhaarOtpResponseDataType> {
    return {
      OtpResponse: 'responseCode',
      error: 'error',
      message: 'message',
      httpCode: 'httpCode',
      reasonCode: 'reasonCode',
    } as Record<keyof AadhaarOtpApiResponseDataType, keyof AadhaarOtpResponseDataType>;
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
    return IobTokenStepEnum.AADHAAR_VALIDATION_OTP_TOKEN;
  }

  /**
   * API endpoint for Aadhaar OTP Request
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.AADHAAR_OTP_REQUEST;
  }

  public get defaultRequestData(): Partial<AadhaarOtpRequestDataType> {
    return {
      type: AADHAAR_OTP_TYPE,
      channel: AADHAAR_CHANNEL_SMS,
    };
  }

  // Transform request to IOB API format with nested structure
  public processRequestBeforeQuery(data: Partial<AadhaarOtpApiRequestDataType>): Record<string, unknown> {
    // Data comes as transposed, we need to access original input
    const originalData = data as unknown as AadhaarOtpRequestDataType;

    const uid = originalData.pan?.slice(-12) || '';

    return {
      TransactionInfo: {
        Pan: originalData.pan,
        Stan: originalData.stan,
        RRN: originalData.rrn,
      },
      Otp: {
        uid,
        txn: originalData.transactionId,
        type: originalData.type || AADHAAR_OTP_TYPE,
        Opts: {
          ch: originalData.channel || AADHAAR_CHANNEL_SMS,
        },
      },
    };
  }

  // Override transposeRequest to pass through original data
  public transposeRequest(data: Partial<AadhaarOtpRequestDataType>): Partial<AadhaarOtpApiRequestDataType> {
    return data as unknown as Partial<AadhaarOtpApiRequestDataType>;
  }

  // Transform IOB API response to internal format
  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as AadhaarOtpApiResponseDataType;
    const transactionInfo = apiResponse.OtpResponse?.TransactionInfo;
    const otpRes = apiResponse.OtpResponse?.OtpRes;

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
      // OTP Response
      transactionId: otpRes?.txn || '',
      otpCode: otpRes?.code || '',
      otpInfo: otpRes?.info || '',
      timestamp: otpRes?.ts || '',
      result: otpRes?.ret || '',
      error: apiResponse.error,
      message: apiResponse.message,
      httpCode: apiResponse.httpCode,
      reasonCode: apiResponse.reasonCode,
    };
  }

  // Override transposeResponse since we already flattened in processResponseBeforeTranspose
  public transposeResponse(data: Record<string, unknown>): Partial<AadhaarOtpResponseDataType> {
    return data as Partial<AadhaarOtpResponseDataType>;
  }
}
