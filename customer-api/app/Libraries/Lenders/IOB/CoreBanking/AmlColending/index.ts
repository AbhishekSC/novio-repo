import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

// Internal Request Data Type
export type AmlColendingRequestDataType = {
  requestUuid: string;
  channelId?: string;
  requestId: string;
  userId: string;
  customerName: string;
  country?: string;
  customerDob: string; // Format: DD/MM/YYYY
};

// API Request Data Type
type AmlColendingApiRequestDataType = {
  RequestUUID: string;
  ChannelId: string;
  Body: {
    RequestID: string;
    UserID: string;
    CustName: string;
    country: string;
    CustDOB?: string;
  };
};

// Internal Response Data Type
export type AmlColendingResponseDataType = {
  status: string;
  code: string;
  amlStatus: string;
  description: string;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

// API Response Data Type
type AmlColendingApiResponseDataType = {
  status: string;
  code: string;
  amlStatus: string;
  description: string;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class AmlColendingService extends Base<
  AmlColendingRequestDataType,
  AmlColendingApiRequestDataType,
  AmlColendingApiResponseDataType,
  AmlColendingResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof AmlColendingRequestDataType, keyof AmlColendingApiRequestDataType> {
    return {
      requestUuid: 'RequestUUID',
      channelId: 'ChannelId',
      requestId: 'Body',
      userId: 'Body',
      customerName: 'Body',
      country: 'Body',
      customerDob: 'Body',
    } as Record<keyof AmlColendingRequestDataType, keyof AmlColendingApiRequestDataType>;
  }

  public responseKeyMap(): Record<keyof AmlColendingApiResponseDataType, keyof AmlColendingResponseDataType> {
    return {
      status: 'status',
      code: 'code',
      amlStatus: 'amlStatus',
      description: 'description',
      error: 'error',
      message: 'message',
      httpCode: 'httpCode',
      reasonCode: 'reasonCode',
    };
  }

  /**
   * Token scope for AML Colending Check: "AMLCoLendingCheck"
   */
  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.AML_COLENDING_CHECK;
  }

  /**
   * Token endpoint for AML Colending Check
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.AML_COLENDING_CHECK;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.AML_COLENDING_TOKEN;
  }

  /**
   * API endpoint for AML Colending Check
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.AML_COLENDING_CHECK;
  }

  public get defaultRequestData(): Partial<AmlColendingRequestDataType> {
    return {
      channelId: 'ESB',
      country: 'IN',
    };
  }

  public processRequestBeforeQuery(data: Partial<AmlColendingApiRequestDataType>): Record<string, unknown> {
    const originalData = data as unknown as AmlColendingRequestDataType;

    const body: Record<string, unknown> = {
      RequestID: originalData.requestId,
      UserID: originalData.userId,
      CustName: originalData.customerName,
      country: originalData.country,
    };

    if (originalData.customerDob) {
      body.CustDOB = originalData.customerDob;
    }

    return {
      RequestUUID: originalData.requestUuid,
      ChannelId: originalData.channelId || 'ESB',
      Body: body,
    };
  }

  public transposeRequest(data: Partial<AmlColendingRequestDataType>): Partial<AmlColendingApiRequestDataType> {
    return data as unknown as Partial<AmlColendingApiRequestDataType>;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as AmlColendingApiResponseDataType;

    return {
      status: apiResponse.status || '',
      code: apiResponse.code || '',
      amlStatus: apiResponse.amlStatus || '',
      description: apiResponse.description || '',
      error: apiResponse.error,
      message: apiResponse.message,
      httpCode: apiResponse.httpCode,
      reasonCode: apiResponse.reasonCode,
    };
  }

  public transposeResponse(data: Record<string, unknown>): Partial<AmlColendingResponseDataType> {
    return data as Partial<AmlColendingResponseDataType>;
  }
}
