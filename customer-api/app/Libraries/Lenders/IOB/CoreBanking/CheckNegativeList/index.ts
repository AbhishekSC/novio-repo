import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

// Internal Request Data Type (what our application uses)
export type CheckNegativeListRequestDataType = {
  // Identifiers
  customerId?: string;
  accountNo?: string;
  id?: string;

  // Personal Info (required for Individual)
  firstName?: string;
  middleName?: string;
  lastName?: string;
  dateOfBirth?: string; // Format: YYYY-MM-DD

  // Contact Info
  telephoneMobile?: string;
  alternateNo?: string;
  landlineNo?: string;
  emailId?: string;
  telephoneOffice?: string;
  telephoneResidence?: string;

  // Family Info
  fatherFirstName?: string;
  fatherMiddleName?: string;
  fatherLastName?: string;
  motherFirstName?: string;
  motherMiddleName?: string;
  motherLastName?: string;
  guardianFirstName?: string;
  guardianMiddleName?: string;
  guardianLastName?: string;

  // Entity Info (for non-individual)
  organizationName?: string;
  entityFirstName?: string;
  entitySecondName?: string;
  entityThirdName?: string;
  entityLastName?: string;
  directorName?: string;

  // Address Info
  addressLine1?: string;
  addressLine2?: string;
  addressLine3?: string;
  cityCode?: string;
  stateCode?: string;
  countryCode?: string;
  pincode?: string;

  // Identity Documents
  pan?: string;
  aadhaarNo?: string;
  passportNo?: string;
  voterId?: string;
  drivingLicenseNo?: string;
  nrega?: string;
  nprId?: string;
  documentId?: string;

  // Business Identifiers
  din?: string;
  gstn?: string;
  udyamRC?: string;
  cin?: string;
  leiNo?: string;

  // Business Info
  dateOfIncorporation?: string; // Format: YYYY-MM-DD
  placeOfIncorporation?: string;

  // Classification
  customerType?: string;
  nationality?: string;
  isIndividual: string; // 'Y' or 'N'
  isExisting: string; // 'Y' or 'N'

  // Risk Info (for Individual)
  residingCountry?: string;
  residingGeography?: string;
  networth?: string;
  nre?: string;
  politicallyExposedPerson?: string;
  relatedToPEPpersons?: string;
  occupationType?: string;
  monthlyIncome?: string;

  // Business Risk Info (for non-Individual)
  countryOfTaxation?: string;
  typeOfLegalEntity?: string;
  revenue?: string;
  beneficialOwnership?: string;
  industryCode?: string;

  // Account Info
  accOrCustomerVintage?: string;
  productsAndServices?: string;
  accountStatus?: string;
  modeOfACopening?: string;
  modeOfOperation?: string;
  branchCode?: string;
};

// API Request Data Type (flat structure as per IOB)
type CheckNegativeListApiRequestDataType = {
  customerId?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  dateOfBirth?: string;
  mobileNo?: string;
  alternateNo?: string;
  landlineNo?: string;
  emailId?: string;
  fatherFirstName?: string;
  fatherMiddleName?: string;
  fatherLastName?: string;
  motherFirstName?: string;
  motherMiddleName?: string;
  motherLastName?: string;
  guardianFirstName?: string;
  guardianMiddleName?: string;
  guardianLastName?: string;
  organizationName?: string;
  pincode?: string;
  customerType?: string;
  pan?: string;
  aadhaarNo?: string;
  passportNo?: string;
  voterId?: string;
  drivingLicenseNo?: string;
  nrega?: string;
  nprId?: string;
  documentId?: string;
  din?: string;
  gstn?: string;
  udyamRC?: string;
  cin?: string;
  leiNo?: string;
  dateOfIncorporation?: string;
  placeOfIncorporation?: string;
  telephoneOffice?: string;
  telephoneResidence?: string;
  entityFirstName?: string;
  entitySecondName?: string;
  entityLastName?: string;
  directorName?: string;
  entityThirdName?: string;
  telephoneMobile?: string;
  addressLine1?: string;
  addressLine2?: string;
  addressLine3?: string;
  cityCode?: string;
  stateCode?: string;
  countryCode?: string;
  branchCode?: string;
  nationality?: string;
  isIndividual: string;
  residingCountry?: string;
  residingGeography?: string;
  networth?: string;
  nre?: string;
  politicallyExposedPerson?: string;
  relatedToPEPpersons?: string;
  occupationType?: string;
  accOrCustomerVintage?: string;
  productsAndServices?: string;
  accountStatus?: string;
  monthlyIncome?: string;
  countryOfTaxation?: string;
  typeOfLegalEntity?: string;
  revenue?: string;
  beneficialOwnership?: string;
  industryCode?: string;
  isExisting: string;
  modeOfACopening?: string;
  id?: string;
  modeOfOperations?: string;
  accountNo?: string;
};

// Negative List Item Type
export type NegativeListItemType = {
  type: string;
  matchScore: number;
  source: string;
  details: string;
};

// Internal Response Data Type
export type CheckNegativeListResponseDataType = {
  success: boolean;
  errorCode: string;
  message: string;
  customerId: string;
  name: string;
  negativeList: NegativeListItemType[];
  messages: string[];
  error?: string;
  httpCode?: number;
  reasonCode?: string;
};

// API Response Data Type
type CheckNegativeListApiResponseDataType = {
  NegativeListResponse: {
    success: boolean;
    errorCode: string;
    message: string;
    data: {
      customerId: string;
      name: string;
      negativeList: NegativeListItemType[];
      msg: string[];
    };
  };
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class CheckNegativeListService extends Base<
  CheckNegativeListRequestDataType,
  CheckNegativeListApiRequestDataType,
  CheckNegativeListApiResponseDataType,
  CheckNegativeListResponseDataType
> {
  constructor() {
    super(Validator);
  }

  /**
   * Token scope for Check Negative List: "negative"
   */
  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.CHECK_NEGATIVE_LIST;
  }

  /**
   * Token endpoint for Check Negative List
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.CHECK_NEGATIVE_LIST;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.CHECK_NEGATIVE_LIST_TOKEN;
  }

  /**
   * API endpoint for Check Negative List
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.CHECK_NEGATIVE_LIST;
  }

  public requestKeyMap(): Record<keyof CheckNegativeListRequestDataType, keyof CheckNegativeListApiRequestDataType> {
    return {
      customerId: 'customerId',
      accountNo: 'accountNo',
      id: 'id',
      firstName: 'firstName',
      middleName: 'middleName',
      lastName: 'lastName',
      dateOfBirth: 'dateOfBirth',
      telephoneMobile: 'telephoneMobile',
      alternateNo: 'alternateNo',
      landlineNo: 'landlineNo',
      emailId: 'emailId',
      telephoneOffice: 'telephoneOffice',
      telephoneResidence: 'telephoneResidence',
      fatherFirstName: 'fatherFirstName',
      fatherMiddleName: 'fatherMiddleName',
      fatherLastName: 'fatherLastName',
      motherFirstName: 'motherFirstName',
      motherMiddleName: 'motherMiddleName',
      motherLastName: 'motherLastName',
      guardianFirstName: 'guardianFirstName',
      guardianMiddleName: 'guardianMiddleName',
      guardianLastName: 'guardianLastName',
      organizationName: 'organizationName',
      entityFirstName: 'entityFirstName',
      entitySecondName: 'entitySecondName',
      entityThirdName: 'entityThirdName',
      entityLastName: 'entityLastName',
      directorName: 'directorName',
      addressLine1: 'addressLine1',
      addressLine2: 'addressLine2',
      addressLine3: 'addressLine3',
      cityCode: 'cityCode',
      stateCode: 'stateCode',
      countryCode: 'countryCode',
      pincode: 'pincode',
      pan: 'pan',
      aadhaarNo: 'aadhaarNo',
      passportNo: 'passportNo',
      voterId: 'voterId',
      drivingLicenseNo: 'drivingLicenseNo',
      nrega: 'nrega',
      nprId: 'nprId',
      documentId: 'documentId',
      din: 'din',
      gstn: 'gstn',
      udyamRC: 'udyamRC',
      cin: 'cin',
      leiNo: 'leiNo',
      dateOfIncorporation: 'dateOfIncorporation',
      placeOfIncorporation: 'placeOfIncorporation',
      customerType: 'customerType',
      nationality: 'nationality',
      isIndividual: 'isIndividual',
      isExisting: 'isExisting',
      residingCountry: 'residingCountry',
      residingGeography: 'residingGeography',
      networth: 'networth',
      nre: 'nre',
      politicallyExposedPerson: 'politicallyExposedPerson',
      relatedToPEPpersons: 'relatedToPEPpersons',
      occupationType: 'occupationType',
      monthlyIncome: 'monthlyIncome',
      countryOfTaxation: 'countryOfTaxation',
      typeOfLegalEntity: 'typeOfLegalEntity',
      revenue: 'revenue',
      beneficialOwnership: 'beneficialOwnership',
      industryCode: 'industryCode',
      accOrCustomerVintage: 'accOrCustomerVintage',
      productsAndServices: 'productsAndServices',
      accountStatus: 'accountStatus',
      modeOfACopening: 'modeOfACopening',
      modeOfOperation: 'modeOfOperations',
      branchCode: 'branchCode',
    };
  }

  public responseKeyMap(): Record<keyof CheckNegativeListApiResponseDataType, keyof CheckNegativeListResponseDataType> {
    return {
      NegativeListResponse: 'success',
      error: 'error',
      message: 'message',
      httpCode: 'httpCode',
      reasonCode: 'reasonCode',
    } as Record<keyof CheckNegativeListApiResponseDataType, keyof CheckNegativeListResponseDataType>;
  }

  public get defaultRequestData(): Partial<CheckNegativeListRequestDataType> {
    return {
      isIndividual: 'Y',
      isExisting: 'N',
      countryCode: 'IN',
      nationality: 'IN',
      modeOfACopening: 'Offline',
    };
  }

  // Transform request - just pass through as all keys are mapped 1:1
  public processRequestBeforeQuery(data: Partial<CheckNegativeListApiRequestDataType>): Record<string, unknown> {
    const originalData = data as unknown as CheckNegativeListRequestDataType;

    // Build request with only non-empty values
    const request: Record<string, unknown> = {};

    // Copy all non-null/undefined values
    Object.entries(originalData).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        request[key] = value;
      }
    });

    return request;
  }

  // Override transposeRequest to pass through original data
  public transposeRequest(
    data: Partial<CheckNegativeListRequestDataType>,
  ): Partial<CheckNegativeListApiRequestDataType> {
    return data as unknown as Partial<CheckNegativeListApiRequestDataType>;
  }

  // Transform IOB API response to internal format
  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as CheckNegativeListApiResponseDataType;
    const response = apiResponse.NegativeListResponse;
    const responseData = response?.data;

    return {
      success: response?.success ?? false,
      errorCode: response?.errorCode || '',
      message: response?.message || '',
      customerId: responseData?.customerId || '',
      name: responseData?.name || '',
      negativeList: responseData?.negativeList || [],
      messages: responseData?.msg || [],
      error: apiResponse.error,
      httpCode: apiResponse.httpCode,
      reasonCode: apiResponse.reasonCode,
    };
  }

  // Override transposeResponse since we already flattened in processResponseBeforeTranspose
  public transposeResponse(data: Record<string, unknown>): Partial<CheckNegativeListResponseDataType> {
    return data as Partial<CheckNegativeListResponseDataType>;
  }
}
