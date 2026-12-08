import Base from '../Base';
import Validator from './Validator';
import { IOB_CARD_MANAGEMENT_API_ENDPOINTS } from '../../contracts/constant';
import { IobCardManagementTokenStepEnum } from '../../contracts/enum';
import Utils from 'App/Utils/Utils';

/**
 * Internal Request Data Type (what our application uses)
 */
export type SessionCreationRequestDataType = {
  requestToken: string;
  userId: string;
  mobileNo: string;
  dob: string; // Format: DD/MM/YYYY
  pan: string;
  clientDeviceId: string;
};

/**
 * API Request Data Type (what IOB Card Management API expects)
 */
type SessionCreationApiRequestDataType = {
  requestToken: string;
  userId: string;
  mobileNo: string;
  dob: string;
  pan: string;
  clientDeviceId: string;
};

/**
 * Internal Response Data Type (what our application uses)
 */
export type SessionCreationResponseDataType = {
  statusCode: string;
  statusDescription: string;
  mpinToken: string | null;
  errors: unknown;
  error: unknown;
};

/**
 * API Response Data Type (what IOB Card Management API returns)
 */
type SessionCreationApiResponseDataType = {
  statusCode: string;
  statusDesc: string;
  data: {
    mpinToken: string;
  } | null;
  errors: unknown;
  error: unknown;
};

/**
 * Session Creation Service for IOB Card Management
 *
 * Creates a session and returns an mPinToken for subsequent API calls.
 *
 * Request Format:
 * {
 *   "requestToken": "...",
 *   "userId": "...",
 *   "mobileNo": "...",
 *   "dob": "DD/MM/YYYY",
 *   "pan": "...",
 *   "clientDeviceId": "..."
 * }
 *
 * Response Format:
 * {
 *   "statusCode": "00000",
 *   "statusDesc": "Session Created Successfully",
 *   "data": {
 *     "mPinToken": "..."
 *   },
 *   "errors": null,
 *   "error": null
 * }
 */
export default class SessionCreationService extends Base<
  SessionCreationRequestDataType,
  SessionCreationApiRequestDataType,
  SessionCreationApiResponseDataType,
  SessionCreationResponseDataType
> {
  constructor() {
    super(Validator);
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobCardManagementTokenStepEnum {
    return IobCardManagementTokenStepEnum.SESSION_CREATION;
  }

  /**
   * API endpoint for Session Creation
   */
  public get serviceEndpoint(): string {
    return Utils.isProduction()
      ? IOB_CARD_MANAGEMENT_API_ENDPOINTS.PROD_SESSION_CREATION
      : IOB_CARD_MANAGEMENT_API_ENDPOINTS.SESSION_CREATION;
  }

  /**
   * Map internal request keys to API request keys
   */
  public requestKeyMap(): Record<keyof SessionCreationRequestDataType, keyof SessionCreationApiRequestDataType> {
    return {
      requestToken: 'requestToken',
      userId: 'userId',
      mobileNo: 'mobileNo',
      dob: 'dob',
      pan: 'pan',
      clientDeviceId: 'clientDeviceId',
    };
  }

  /**
   * Map API response keys to internal response keys
   */
  public responseKeyMap(): Record<keyof SessionCreationApiResponseDataType, keyof SessionCreationResponseDataType> {
    return {
      statusCode: 'statusCode',
      statusDesc: 'statusDescription',
      data: 'data' as keyof SessionCreationResponseDataType, // Will be processed separately
      errors: 'errors',
      error: 'error',
    };
  }

  /**
   * Transform API response before transposing
   */
  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as SessionCreationApiResponseDataType;

    return {
      statusCode: apiResponse.statusCode,
      statusDesc: apiResponse.statusDesc,
      mPinToken: apiResponse.data?.mpinToken || null,
      errors: apiResponse.errors,
      error: apiResponse.error,
    };
  }

  /**
   * Override transposeResponse to handle the flattened response
   */
  public transposeResponse(data: Record<string, unknown>): Partial<SessionCreationResponseDataType> {
    return {
      statusCode: data.statusCode as string,
      statusDescription: data.statusDesc as string,
      mpinToken: data.mPinToken as string | null,
      errors: data.errors,
      error: data.error,
    };
  }

  /**
   * Check if the session was created successfully
   *
   * @param response - API response
   * @returns true if session was created successfully
   */
  public static isSuccess(response: Partial<SessionCreationResponseDataType>): boolean {
    return response.statusCode === '00000';
  }
}
