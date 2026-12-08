import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

// Internal Request Data Type (what our application uses)
export type DedupeServiceRequestDataType = {
  requestUuid: string;
  channelId: string;
  requestId: string;
  pan: string;
  userId: string;
  aadhaar?: string;
  mobileNo?: string;
  dob?: string;
};

// API Request Data Type (what IOB API expects)
type DedupeServiceApiRequestDataType = {
  RequestUUID: string;
  ChannelId: string;
  Body: {
    requestID: string;
    pan: string;
    userID: string;
    aadhaar: string;
    mobileNo: string;
    dob: string;
  };
};

// Dedupe Detail Item
export type DedupeDetailItem = {
  customerId: string;
  name: string;
};

// Internal Response Data Type (what our application uses)
export type DedupeServiceResponseDataType = {
  requestUuid: string;
  correlationId: string;
  status: string;
  remarks: string;
  deDupeDet: DedupeDetailItem[];
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

// API Response Data Type (what IOB API returns)
type DedupeServiceApiResponseDataType = {
  Header: {
    requestUUID: string;
    corelationId: number;
  };
  Body: {
    deDupeDet: Array<{
      customerId: string;
      name: string;
    }>;
    status: string;
    remarks: string;
  };
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class DedupeService extends Base<
  DedupeServiceRequestDataType,
  DedupeServiceApiRequestDataType,
  DedupeServiceApiResponseDataType,
  DedupeServiceResponseDataType
> {
  constructor() {
    super(Validator);
  }

  /**
   * Token scope for Dedupe Service: "dedupe"
   */
  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.DEDUPE_SERVICE;
  }

  /**
   * Token endpoint for Dedupe Service
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.DEDUPE_SERVICE;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.DEDUPE_TOKEN;
  }

  /**
   * API endpoint for Dedupe Service
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.DEDUPE_SERVICE;
  }

  public requestKeyMap(): Record<keyof DedupeServiceRequestDataType, keyof DedupeServiceApiRequestDataType> {
    return {
      requestUuid: 'RequestUUID',
      channelId: 'ChannelId',
      requestId: 'Body',
      pan: 'Body',
      userId: 'Body',
      aadhaar: 'Body',
      mobileNo: 'Body',
      dob: 'Body',
    } as Record<keyof DedupeServiceRequestDataType, keyof DedupeServiceApiRequestDataType>;
  }

  // Transform request to IOB API format with new structure
  public processRequestBeforeQuery(data: Partial<DedupeServiceApiRequestDataType>): Record<string, unknown> {
    // Data comes as transposed, we need to access original input
    const originalData = data as unknown as DedupeServiceRequestDataType;

    return {
      RequestUUID: originalData.requestUuid,
      ChannelId: originalData.channelId,
      Body: {
        requestID: originalData.requestId,
        pan: originalData.pan,
        userID: originalData.userId,
        aadhaar: originalData.aadhaar || '',
        mobileNo: originalData.mobileNo || '',
        dob: originalData.dob || '',
      },
    };
  }

  // Override transposeRequest to pass through original data
  public transposeRequest(data: Partial<DedupeServiceRequestDataType>): Partial<DedupeServiceApiRequestDataType> {
    return data as unknown as Partial<DedupeServiceApiRequestDataType>;
  }

  public responseKeyMap(): Record<keyof DedupeServiceApiResponseDataType, keyof DedupeServiceResponseDataType> {
    return {
      requestUUID: 'requestUuid',
      corelationId: 'correlationId',
      status: 'status',
      remarks: 'remarks',
      deDupeDet: 'deDupeDet',
      error: 'error',
      message: 'message',
      httpCode: 'httpCode',
      reasonCode: 'reasonCode',
    } as unknown as Record<keyof DedupeServiceApiResponseDataType, keyof DedupeServiceResponseDataType>;
  }

  // Transform IOB API response to internal format
  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as DedupeServiceApiResponseDataType;
    const header = apiResponse.Header || { requestUUID: '', corelationId: 0 };
    const body = apiResponse.Body || { deDupeDet: [], status: '', remarks: '' };

    return {
      requestUuid: header.requestUUID,
      correlationId: String(header.corelationId),
      status: body.status,
      remarks: body.remarks,
      deDupeDet: body.deDupeDet || [],
      error: apiResponse.error,
      message: apiResponse.message,
      httpCode: apiResponse.httpCode,
      reasonCode: apiResponse.reasonCode,
    };
  }

  // Override transposeResponse to return the already processed data
  public transposeResponse(data: Record<string, unknown>): Partial<DedupeServiceResponseDataType> {
    return data as Partial<DedupeServiceResponseDataType>;
  }

  public get defaultRequestData(): Partial<DedupeServiceRequestDataType> {
    return {
      channelId: 'ESB',
    };
  }
}
