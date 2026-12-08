import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant/index';
import { IobTokenStepEnum } from '../../contracts/enum';

// Internal Request Data Type (what our application uses)
export type LienMarkUnmarkRequestDataType = {
  requestUuid: string;
  channelId: string;
  requestId: string;
  checkerId: string;
  makerId: string;
  userId: string;
  lienType: string; // M for Mark, U for Unmark
  blockAmount: string; // String format as per API spec (e.g., "1.00")
  accountNumber: string;
  reason: string;
  blockId?: string; // Required for Unmark operation
};

// API Request Data Type (what IOB API expects)
type LienMarkUnmarkApiRequestDataType = {
  RequestUUID: string;
  ChannelId: string;
  Body: {
    requestID: string;
    checkerID: string;
    makerID: string;
    userID: string;
    lienType: string;
    blockAmount: string;
    accountNumber: string;
    reason: string;
    blockId?: string;
  };
};

// Internal Response Data Type (what our application uses)
export type LienMarkUnmarkResponseDataType = {
  requestUuid: string;
  correlationId: string;
  blockId: string;
  status: string;
  remarks: string;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

// API Response Data Type (what IOB API returns)
type LienMarkUnmarkApiResponseDataType = {
  RequestUUID: string;
  CorelationId: string;
  Body: {
    blockId: string;
    status: string;
    remarks: string;
  };
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class LienMarkUnmarkService extends Base<
  LienMarkUnmarkRequestDataType,
  LienMarkUnmarkApiRequestDataType,
  LienMarkUnmarkApiResponseDataType,
  LienMarkUnmarkResponseDataType
> {
  constructor() {
    super(Validator);
  }

  /**
   * Token scope for Lien Mark/Unmark: "LienMark" (as per IOB documentation)
   */
  public get tokenScope(): string {
    return 'LienMark';
  }

  /**
   * Token endpoint for Lien Mark/Unmark
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.LIEN_MARK_UNMARK;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.LIEN_MARK_UNMARK_TOKEN;
  }

  /**
   * API endpoint for Lien Mark/Unmark
   * Note: This is an internal API as per IOB documentation
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.LIEN_MARK_UNMARK;
  }

  public requestKeyMap(): Record<keyof LienMarkUnmarkRequestDataType, keyof LienMarkUnmarkApiRequestDataType> {
    // Not used since we override transposeRequest
    return {} as Record<keyof LienMarkUnmarkRequestDataType, keyof LienMarkUnmarkApiRequestDataType>;
  }

  public responseKeyMap(): Record<keyof LienMarkUnmarkApiResponseDataType, keyof LienMarkUnmarkResponseDataType> {
    // Not used since we override transposeResponse
    return {} as Record<keyof LienMarkUnmarkApiResponseDataType, keyof LienMarkUnmarkResponseDataType>;
  }

  // Override transposeRequest to transform to nested API format
  public transposeRequest(data: Partial<LienMarkUnmarkRequestDataType>): Partial<LienMarkUnmarkApiRequestDataType> {
    return {
      RequestUUID: data.requestUuid,
      ChannelId: data.channelId,
      Body: {
        requestID: data.requestId,
        checkerID: data.checkerId,
        makerID: data.makerId,
        userID: data.userId,
        lienType: data.lienType,
        blockAmount: data.blockAmount, // Already a string as per API spec
        accountNumber: data.accountNumber,
        reason: data.reason,
        blockId: data.blockId || '',
      },
    } as Partial<LienMarkUnmarkApiRequestDataType>;
  }

  // Override transposeResponse to transform from nested API format
  public transposeResponse(data: Record<string, unknown>): Partial<LienMarkUnmarkResponseDataType> {
    const apiResponse = data as LienMarkUnmarkApiResponseDataType;
    const body = apiResponse.Body || ({} as LienMarkUnmarkApiResponseDataType['Body']);

    return {
      requestUuid: apiResponse.RequestUUID,
      correlationId: apiResponse.CorelationId,
      blockId: body.blockId,
      status: body.status,
      remarks: body.remarks,
      error: data.error as string,
      message: data.message as string,
      httpCode: data.httpCode as number,
      reasonCode: data.reasonCode as string,
    };
  }
}
