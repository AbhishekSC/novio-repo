import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

// Internal Request Data Type
export type CreateCifRequestDataType = {
  requestUuid: string;
  channelId?: string;
  requestId: string;
  userId: string;
  makerId: string;
  checkerId: string;
  salutation: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth: string; // Format: DD-MM-YYYY
  placeOfBirth?: string;
  countryOfBirth?: string;
  gender: string;
  fatherName?: string;
  motherName?: string;
  maritalStatus?: string;
  spouseName?: string;
  residentStatus?: string;
  organizationCode?: string;
  occupationCode?: string;
  eduQualification?: string;
  religionCode?: string;
  socialStatus?: string;
  customerType?: string;
  tdsSlabRate?: string;
  staffFlag?: string;
  staffId?: number;
  nreFlag?: string;
  nreDate?: string;
  purpose?: string;
  incomeSource?: string;
  totalIncome?: string;
  riskPerception?: string;
  riskActivity?: string;
  employmentStatus?: string;
  incomeNature?: string;
  countryCode: string;
  stateCode: string;
  address1: string;
  address2?: string;
  address3?: string;
  cityCode: string;
  pinCode: string;
  mobile: string;
  emailId?: string;
  panNo?: string;
  form60?: string;
  passportNo?: string;
  passportValidity?: string;
  aadharNo?: string;
  addressProof?: string;
  addressProofIssueBy?: string;
  addressProofNo?: string;
  addressProofPlace?: string;
  idProof?: string;
  idProofIssueBy?: string;
  idProofNo?: string;
  idProofPlace?: string;
  guardianCif?: string;
  guardianName?: string;
  guardianRelation?: string;
  brCode?: string;
  refNumber: string;
};

// API Request Data Type
type CreateCifApiRequestDataType = {
  RequestUUID: string;
  ChannelId: string;
  Body: {
    requestID: string;
    userID: string;
    makerID: string;
    checkerID: string;
    salutation: string;
    firstName: string;
    middleName: string;
    lastName: string;
    dateOfBirth: string;
    placeOfBirth: string;
    countryOfBirth: string;
    gender: string;
    fatherName: string;
    motherName: string;
    maritalStatus: string;
    spouseName?: string;
    residentStatus: string;
    organizationCode: string;
    occupationCode: string;
    eduQualification: string;
    religionCode: string;
    socialStatus: string;
    customerType: string;
    tdsSlabRate: string;
    staffFlg: string;
    staffId?: number;
    nreFlag: string;
    nreDate?: string;
    purpose: string;
    incomeSource: string;
    totalIncome: string;
    riskPerception: string;
    riskActivity: string;
    employmentStatus: string;
    incomeNature: string;
    countryCode: string;
    stateCode: string;
    address1: string;
    address2: string;
    address3: string;
    cityCode: string;
    pinCode: string;
    mobile: string;
    emailId: string;
    panNo: string;
    form60: string;
    passportNo: string;
    passportValidity: string;
    aadharNo: string;
    addressProof: string;
    addressProofIssueBy: string;
    addressProofNo: string;
    addressProofPlace: string;
    idProof: string;
    idProofIssueBy: string;
    idProofNo: string;
    idProofPlace: string;
    guardianCif: string;
    guardianName: string;
    guardianRelation: string;
    brcode: string;
    refNumber: string;
  };
};

// Internal Response Data Type
export type CreateCifResponseDataType = {
  requestUuid: string;
  channelId: string;
  status: string;
  errorCode: string;
  errorDescription: string;
  remarks: string;
  cifId?: string;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

// API Response Data Type
type CreateCifApiResponseDataType = {
  RequestUUID: string;
  ChannelId: string;
  body: {
    executeFinacleScriptResponse: {
      ExecuteFinacleScriptOutputVO: string;
      executeFinacleScript_CustomData: {
        status: string;
        errorCode: string;
        errorDescription: string;
        remarks: string;
        customerId?: string;
      };
    };
  };
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class CreateCifService extends Base<
  CreateCifRequestDataType,
  CreateCifApiRequestDataType,
  CreateCifApiResponseDataType,
  CreateCifResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof CreateCifRequestDataType, keyof CreateCifApiRequestDataType> {
    return {
      requestUuid: 'RequestUUID',
      channelId: 'ChannelId',
    } as Record<keyof CreateCifRequestDataType, keyof CreateCifApiRequestDataType>;
  }

  public responseKeyMap(): Record<keyof CreateCifApiResponseDataType, keyof CreateCifResponseDataType> {
    return {
      RequestUUID: 'requestUuid',
      ChannelId: 'channelId',
      body: 'status',
      error: 'error',
      message: 'message',
      httpCode: 'httpCode',
      reasonCode: 'reasonCode',
    } as Record<keyof CreateCifApiResponseDataType, keyof CreateCifResponseDataType>;
  }

  /**
   * Token scope for Create CIF: "createcif"
   */
  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.CREATE_CIF;
  }

  /**
   * Token endpoint for Create CIF
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.CREATE_CIF;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.CREATE_CIF_TOKEN;
  }

  /**
   * API endpoint for Create CIF
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.CREATE_CIF;
  }

  public get defaultRequestData(): Partial<CreateCifRequestDataType> {
    return {
      channelId: 'COR',
      countryOfBirth: 'IN',
      countryCode: 'IN',
      customerType: 'IND',
    };
  }

  public processRequestBeforeQuery(data: Partial<CreateCifApiRequestDataType>): Record<string, unknown> {
    const originalData = data as unknown as CreateCifRequestDataType;

    return {
      RequestUUID: originalData.requestUuid,
      ChannelId: originalData.channelId || 'COR',
      Body: {
        requestID: originalData.requestId,
        userID: originalData.userId,
        makerID: originalData.makerId,
        checkerID: originalData.checkerId,
        salutation: originalData.salutation,
        firstName: originalData.firstName,
        middleName: originalData.middleName || '',
        lastName: originalData.lastName,
        dateOfBirth: originalData.dateOfBirth,
        placeOfBirth: originalData.placeOfBirth || '',
        countryOfBirth: originalData.countryOfBirth || 'IN',
        gender: originalData.gender,
        fatherName: originalData.fatherName || '',
        motherName: originalData.motherName || '',
        maritalStatus: originalData.maritalStatus || '',
        ...(originalData?.spouseName ? { spouseName: originalData.spouseName } : {}),
        residentStatus: originalData.residentStatus || '',
        organizationCode: originalData.organizationCode || '',
        occupationCode: originalData.occupationCode || '',
        eduQualification: originalData.eduQualification || '',
        religionCode: originalData.religionCode || '',
        socialStatus: originalData.socialStatus || '',
        customerType: originalData.customerType || 'IND',
        tdsSlabRate: originalData.tdsSlabRate || '',
        staffFlg: originalData.staffFlag || 'N',
        ...(originalData?.staffId ? { staffId: originalData.staffId } : {}),
        nreFlag: originalData.nreFlag || 'N',
        ...(originalData?.nreDate ? { nreDate: originalData.nreDate } : {}),
        purpose: originalData.purpose || '',
        incomeSource: originalData.incomeSource || '',
        totalIncome: originalData.totalIncome || '',
        riskPerception: originalData.riskPerception || '',
        riskActivity: originalData.riskActivity || '',
        employmentStatus: originalData.employmentStatus || '',
        incomeNature: originalData.incomeNature || '',
        countryCode: originalData.countryCode || 'IN',
        stateCode: originalData.stateCode,
        address1: originalData.address1,
        ...(originalData?.address2 ? { address2: originalData.address2 } : {}),
        ...(originalData?.address3 ? { address3: originalData.address3 } : {}),
        cityCode: originalData.cityCode,
        pinCode: originalData.pinCode,
        mobile: originalData.mobile,
        emailId: originalData?.emailId,
        panNo: originalData?.panNo,
        ...(originalData?.form60 ? { form60: originalData.form60 } : {}),
        ...(originalData?.passportNo ? { passportNo: originalData.passportNo } : {}),
        ...(originalData?.passportValidity ? { passportValidity: originalData.passportValidity } : {}),
        aadharNo: originalData.aadharNo || '',
        addressProof: originalData.addressProof || '',
        addressProofIssueBy: originalData.addressProofIssueBy || '',
        addressProofNo: originalData.addressProofNo || '',
        addressProofPlace: originalData.addressProofPlace || '',
        idProof: originalData.idProof || '',
        idProofIssueBy: originalData.idProofIssueBy || '',
        idProofNo: originalData.idProofNo || '',
        idProofPlace: originalData.idProofPlace || '',
        guardianCif: originalData.guardianCif || '',
        guardianName: originalData.guardianName || '',
        guardianRelation: originalData.guardianRelation || '',
        brcode: originalData.brCode || '',
        refNumber: originalData?.refNumber,
      },
    };
  }

  public transposeRequest(data: Partial<CreateCifRequestDataType>): Partial<CreateCifApiRequestDataType> {
    return data as unknown as Partial<CreateCifApiRequestDataType>;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as CreateCifApiResponseDataType;
    const customData = apiResponse.body?.executeFinacleScriptResponse?.executeFinacleScript_CustomData;

    return {
      requestUuid: apiResponse.RequestUUID || '',
      channelId: apiResponse.ChannelId || '',
      status: customData?.status || '',
      errorCode: customData?.errorCode || '',
      errorDescription: customData?.errorDescription || '',
      remarks: customData?.remarks || '',
      cifId: customData?.customerId || '',
      error: apiResponse.error,
      message: apiResponse.message,
      httpCode: apiResponse.httpCode,
      reasonCode: apiResponse.reasonCode,
    };
  }

  public transposeResponse(data: Record<string, unknown>): Partial<CreateCifResponseDataType> {
    return data as Partial<CreateCifResponseDataType>;
  }
}
