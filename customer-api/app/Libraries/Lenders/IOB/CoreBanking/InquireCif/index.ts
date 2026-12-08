import Base from '../Base';
import Validator from './Validator';
import { IOB_API_ENDPOINTS, IOB_TOKEN_ENDPOINTS, IOB_TOKEN_SCOPES } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

export type InquireCifRequestDataType = {
  requestUuid: string;
  channelId: string;
  requestId: string;
  userId: string;
  customerId: string;
};

type InquireCifApiRequestDataType = {
  RequestUUID: string;
  ChannelId: string;
  Body: {
    requestID: string;
    userID: string;
    customerId: string;
  };
};

export type InquireCifResponseDataType = {
  requestId: string;
  status: string;
  channelId?: string;
  cifId?: string;
  gender?: string;
  fatherName?: string;
  motherName?: string;
  aadhaarNo?: string;
  address1?: string;
  address2?: string;
  address3?: string;
  cityCode?: string;
  pinCode?: string;
  district?: string;
  maritalStatus?: string;
  residentStatus?: string;
  socialStatus?: string;
  employmentStatus?: string;
  remarks: string;
  customData?: Record<string, unknown>;
  body?: Record<string, unknown>;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

type ExecuteFinacleScriptCustomData = {
  status?: string;
  remarks?: string;
  salutation?: string;
  firstName?: string;
  middleName?: unknown;
  lastName?: string;
  dateOfBirth?: string;
  placeOfBirth?: string;
  countryOfBirth?: unknown;
  gender?: string;
  cif_id?: string;
  fatherName?: string;
  motherName?: string;
  maritalStatus?: string;
  spouseName?: string;
  residentStatus?: string;
  organizationCode?: string;
  occupationCode?: string;
  eduQualification?: unknown;
  religionCode?: string;
  socialStatus?: string;
  customerType?: string;
  tdsSlabRate?: string;
  staffFlg?: string;
  staffId?: unknown;
  nreFlag?: string;
  nreDate?: unknown;
  purpose?: unknown;
  incomeSource?: string;
  totalIncome?: string;
  riskPerception?: string;
  riskActivity?: string;
  sttl?: string;
  employmentStatus?: string;
  incomeNature?: string;
  countryCode?: string;
  stateCode?: string;
  address1?: string;
  address2?: unknown;
  address3?: unknown;
  cityCode?: string;
  district?: string;
  pinCode?: string;
  mobile?: string;
  emailId?: unknown;
  panNo?: string;
  form60?: unknown;
  passportNo?: unknown;
  passportValidity?: unknown;
  aadharNo?: string;
  guardianCif?: unknown;
  guardianName?: unknown;
  guardianRelation?: unknown;
  documentDetail?: {
    idProof?: string;
    idProofIssueBy?: unknown;
    idProofNo?: string;
    idProofPlace?: string;
  };
};

type InquireCifApiResponseDataType = {
  RequestUUID?: string;
  ChannelId?: string;
  body?: {
    executeFinacleScriptResponse?: {
      ExecuteFinacleScriptOutputVO?: string;
      executeFinacleScript_CustomData?: ExecuteFinacleScriptCustomData;
    };
  };
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class InquireCifService extends Base<
  InquireCifRequestDataType,
  InquireCifApiRequestDataType,
  InquireCifApiResponseDataType,
  InquireCifResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.INQUIRE_CIF;
  }

  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.INQUIRE_CIF;
  }

  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.INQUIRE_CIF_TOKEN;
  }

  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.INQUIRE_CIF;
  }

  public get defaultRequestData(): Partial<InquireCifRequestDataType> {
    return {
      channelId: 'COR',
    };
  }

  public requestKeyMap(): Record<keyof InquireCifRequestDataType, keyof InquireCifApiRequestDataType> {
    return {
      requestUuid: 'RequestUUID',
      channelId: 'ChannelId',
      requestId: 'Body',
      userId: 'Body',
      customerId: 'Body',
    } as Record<keyof InquireCifRequestDataType, keyof InquireCifApiRequestDataType>;
  }

  public responseKeyMap(): Record<keyof InquireCifApiResponseDataType, keyof InquireCifResponseDataType> {
    return {
      RequestUUID: 'requestId',
      ChannelId: 'requestId',
      body: 'body',
      error: 'error',
      message: 'message',
      httpCode: 'httpCode',
      reasonCode: 'reasonCode',
    } as unknown as Record<keyof InquireCifApiResponseDataType, keyof InquireCifResponseDataType>;
  }

  public processRequestBeforeQuery(data: Partial<InquireCifApiRequestDataType>): Record<string, unknown> {
    const originalData = data as unknown as InquireCifRequestDataType;

    return {
      RequestUUID: originalData.requestUuid,
      ChannelId: originalData.channelId || 'COR',
      Body: {
        requestID: originalData.requestId,
        userID: originalData.userId,
        customerId: originalData.customerId,
      },
    };
  }

  public transposeRequest(data: Partial<InquireCifRequestDataType>): Partial<InquireCifApiRequestDataType> {
    return data as unknown as Partial<InquireCifApiRequestDataType>;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as InquireCifApiResponseDataType;
    const customData = apiResponse.body?.executeFinacleScriptResponse?.executeFinacleScript_CustomData || {};

    return {
      status: typeof customData.status === 'string' ? customData.status : '',
      requestId: typeof apiResponse.RequestUUID === 'string' ? apiResponse.RequestUUID : '',
      channelId: typeof apiResponse.ChannelId === 'string' ? apiResponse.ChannelId : '',
      maritalStatus: typeof customData.maritalStatus === 'string' ? customData.maritalStatus : undefined,
      cifId: typeof customData.cif_id === 'string' ? customData.cif_id : undefined,
      gender: typeof customData.gender === 'string' ? customData.gender : undefined,
      fatherName: typeof customData.fatherName === 'string' ? customData.fatherName : undefined,
      motherName: typeof customData.motherName === 'string' ? customData.motherName : undefined,
      aadhaarNo: typeof customData.aadharNo === 'string' ? customData.aadharNo : undefined,
      address1: typeof customData.address1 === 'string' ? customData.address1 : undefined,
      address2: typeof customData.address2 === 'string' ? customData.address2 : undefined,
      address3: typeof customData.address3 === 'string' ? customData.address3 : undefined,
      cityCode: typeof customData.cityCode === 'string' ? customData.cityCode : undefined,
      pinCode: typeof customData.pinCode === 'string' ? customData.pinCode : undefined,
      district: typeof customData.district === 'string' ? customData.district : undefined,
      customData,
    };
  }

  public transposeResponse(data: Record<string, unknown>): Partial<InquireCifResponseDataType> {
    return data as Partial<InquireCifResponseDataType>;
  }
}
