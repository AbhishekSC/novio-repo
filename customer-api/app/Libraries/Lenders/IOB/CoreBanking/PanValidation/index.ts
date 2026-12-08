import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

// Internal Request Data Type (what our application uses)
export type PanValidationRequestDataType = {
  pan: string;
  name: string;
  fatherName?: string;
  dateOfBirth: string; // Format: DD/MM/YYYY
};

// API Request Data Type (what IOB API expects)
type PanValidationApiRequestDataType = {
  pan: string;
  name: string;
  fathername: string;
  dob: string;
};

// Internal Response Data Type (what our application uses)
export type PanValidationResponseDataType = {
  responseCode: string;
  responseDescription: string;
  pan: string;
  panStatus: string;
  name: string;
  fatherName: string;
  dateOfBirth: string;
  seedingStatus: string;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

// API Response Data Type (what IOB API returns)
type PanValidationApiResponseDataType = {
  Response_Code: string;
  Response_Desc: string;
  outputData: Array<{
    pan: string;
    pan_status: string;
    name: string;
    fathername: string;
    dob: string;
    seeding_status: string;
  }>;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class PanValidationService extends Base<
  PanValidationRequestDataType,
  PanValidationApiRequestDataType,
  PanValidationApiResponseDataType,
  PanValidationResponseDataType
> {
  constructor() {
    super(Validator);
  }

  /**
   * Token scope for PAN Validation: "validate"
   */
  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.PAN_VALIDATION;
  }

  /**
   * Token endpoint for PAN Validation
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.PAN_VALIDATION;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.PAN_VALIDATION_TOKEN;
  }

  /**
   * API endpoint for PAN Validation
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.PAN_VALIDATION;
  }

  public requestKeyMap(): Record<keyof PanValidationRequestDataType, keyof PanValidationApiRequestDataType> {
    return {
      pan: 'pan',
      name: 'name',
      fatherName: 'fathername',
      dateOfBirth: 'dob',
    };
  }

  public responseKeyMap(): Record<keyof PanValidationApiResponseDataType, keyof PanValidationResponseDataType> {
    return {
      Response_Code: 'responseCode',
      Response_Desc: 'responseDescription',
      outputData: 'outputData' as keyof PanValidationResponseDataType, // This will be processed separately
      error: 'error',
      message: 'message',
      httpCode: 'httpCode',
      reasonCode: 'reasonCode',
    };
  }

  public get defaultRequestData(): Partial<PanValidationRequestDataType> {
    return {
      fatherName: '',
    };
  }

  // Transform request to IOB API format with inputData array
  public processRequestBeforeQuery(data: Partial<PanValidationApiRequestDataType>): Record<string, unknown> {
    return {
      inputData: [
        {
          pan: data.pan,
          name: data.name,
          fathername: data.fathername || '',
          dob: data.dob,
        },
      ],
    };
  }

  // Transform IOB API response to internal format
  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as PanValidationApiResponseDataType;
    const outputData = apiResponse.outputData?.[0];

    return {
      Response_Code: apiResponse.Response_Code,
      Response_Desc: apiResponse.Response_Desc,
      pan: outputData?.pan,
      pan_status: outputData?.pan_status || '',
      name: outputData?.name,
      fathername: outputData?.fathername || '',
      dob: outputData?.dob,
      seeding_status: outputData?.seeding_status || '',
      error: apiResponse.error,
      message: apiResponse.message,
      httpCode: apiResponse.httpCode,
      reasonCode: apiResponse.reasonCode,
    };
  }

  // Override transposeResponse to handle the flattened response
  public transposeResponse(data: Record<string, unknown>): Partial<PanValidationResponseDataType> {
    return {
      responseCode: data.Response_Code as string,
      responseDescription: data.Response_Desc as string,
      pan: data.pan as string,
      panStatus: data.pan_status as string,
      name: data.name as string,
      fatherName: data.fathername as string,
      dateOfBirth: data.dob as string,
      seedingStatus: data.seeding_status as string,
      error: data.error as string,
      message: data.message as string,
      httpCode: data.httpCode as number,
      reasonCode: data.reasonCode as string,
    };
  }
}
