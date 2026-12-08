import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

// Internal Request Data Type
export type RiskProfileRequestDataType = {
  firstName: string;
  lastName?: string;
  dateOfBirth: string; // Format: YYYY-MM-DD
  emailId?: string;
  pan?: string;
  aadhaarNo?: string;
  telephoneMobile: string;
  // Address
  addressLine1: string;
  addressLine2?: string;
  cityCode: string;
  stateCode: string;
  pincode: string;
  countryCode?: string;
  // Occupation & Income
  occupationType?: string;
  monthlyIncome?: string;
  revenue?: string;
  networth?: string;
  // Business Info
  industryCode?: string;
  gstn?: string;
  productsAndServices?: string;
  typeOfLegalEntity?: string;
  dateOfIncorporation?: string;
  placeOfIncorporation?: string;
  // PEP & Risk
  politicallyExposedPerson?: string;
  relatedToPEPpersons?: string;
  beneficialOwnership?: string;
  // Other Info
  nationality?: string;
  residingCountry?: string;
  countryOfTaxation?: string;
  nre?: string;
  modeOfACopening?: string;
  modeOfOperations?: string;
  isIndividual?: string;
  isExisting?: string;
  customerId?: string;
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
  // Entity Info
  entityFirstName?: string;
  entitySecondName?: string;
  entityThirdName?: string;
  entityLastName?: string;
  organizationName?: string;
  directorName?: string;
  din?: string;
  cin?: string;
  leiNo?: string;
  // Other IDs
  voterId?: string;
  passportNo?: string;
  drivingLicenseNo?: string;
  nprId?: string;
  nrega?: string;
  documentId?: string;
  // Phone numbers
  telephoneResidence?: string;
  telephoneOffice?: string;
  landlineNo?: string;
  alternateNo?: string;
  // Other
  branchCode?: string;
  accountStatus?: string;
  accOrCustomerVintage?: string;
  residingGeography?: string;
};

// API Request Data Type (flat structure as per original request)
type RiskProfileApiRequestDataType = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  emailId: string;
  pan: string;
  aadhaarNo: string;
  telephoneMobile: string;
  addressLine1: string;
  addressLine2: string;
  cityCode: string;
  stateCode: string;
  pincode: string;
  countryCode: string;
  occupationType: string;
  monthlyIncome: string;
  revenue: string;
  networth: string;
  industryCode: string;
  gstn: string;
  productsAndServices: string;
  typeOfLegalEntity: string;
  dateOfIncorporation: string;
  placeOfIncorporation: string;
  politicallyExposedPerson: string;
  relatedToPEPpersons: string;
  beneficialOwnership: string;
  nationality: string;
  residingCountry: string;
  countryOfTaxation: string;
  nre: string;
  modeOfACopening: string;
  modeOfOperations: string;
  isIndividual: string;
  isExisting: string;
  customerId: string;
  customerType: string;
  fatherFirstName: string;
  fatherMiddleName: string;
  fatherLastName: string;
  motherFirstName: string;
  motherMiddleName: string;
  motherLastName: string;
  guardianFirstName: string;
  guardianMiddleName: string;
  guardianLastName: string;
  entityFirstName: string;
  entitySecondName: string;
  entityThirdName: string;
  entityLastName: string;
  organizationName: string;
  directorName: string;
  din: string;
  cin: string;
  leiNo: string;
  voterId: string;
  passportNo: string;
  drivingLicenseNo: string;
  nprId: string;
  nrega: string;
  documentId: string;
  telephoneResidence: string;
  telephoneOffice: string;
  landlineNo: string;
  alternateNo: string;
  branchCode: string;
  accountStatus: string;
  accOrCustomerVintage: string;
  residingGeography: string;
};

// Risk Detail Type
export type RiskPerformCustomerDetailType = {
  question: string;
  option: string;
  score: number;
};

// Internal Response Data Type
export type RiskProfileResponseDataType = {
  success: boolean;
  errorCode: string | null;
  message: string | null;
  customerId: string;
  isError: boolean;
  errorMsg: string | null;
  name: string;
  riskLevel: string;
  score: number;
  riskPerformCustomerDetailsList: RiskPerformCustomerDetailType[];
  messages: string[];
  error?: string;
  httpCode?: number;
  reasonCode?: string;
};

// API Response Data Type
type RiskProfileApiResponseDataType = {
  RiskProfileResponse: {
    success: boolean;
    errorCode: string | null;
    message: string | null;
    data: {
      customerId: string;
      isError: boolean;
      errorMsg: string | null;
      name: string;
      riskLevel: string;
      score: number;
      riskPerformCustomerDetailsList: Array<{
        question: string;
        option: string;
        score: number;
      }>;
      msg: string[];
    };
  };
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class RiskProfileService extends Base<
  RiskProfileRequestDataType,
  RiskProfileApiRequestDataType,
  RiskProfileApiResponseDataType,
  RiskProfileResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof RiskProfileRequestDataType, keyof RiskProfileApiRequestDataType> {
    return {
      firstName: 'firstName',
      lastName: 'lastName',
      dateOfBirth: 'dateOfBirth',
      emailId: 'emailId',
      pan: 'pan',
      aadhaarNo: 'aadhaarNo',
      telephoneMobile: 'telephoneMobile',
      addressLine1: 'addressLine1',
      addressLine2: 'addressLine2',
      cityCode: 'cityCode',
      stateCode: 'stateCode',
      pincode: 'pincode',
      countryCode: 'countryCode',
      occupationType: 'occupationType',
      monthlyIncome: 'monthlyIncome',
      revenue: 'revenue',
      networth: 'networth',
      industryCode: 'industryCode',
      gstn: 'gstn',
      productsAndServices: 'productsAndServices',
      typeOfLegalEntity: 'typeOfLegalEntity',
      dateOfIncorporation: 'dateOfIncorporation',
      placeOfIncorporation: 'placeOfIncorporation',
      politicallyExposedPerson: 'politicallyExposedPerson',
      relatedToPEPpersons: 'relatedToPEPpersons',
      beneficialOwnership: 'beneficialOwnership',
      nationality: 'nationality',
      residingCountry: 'residingCountry',
      countryOfTaxation: 'countryOfTaxation',
      nre: 'nre',
      modeOfACopening: 'modeOfACopening',
      modeOfOperations: 'modeOfOperations',
      isIndividual: 'isIndividual',
      isExisting: 'isExisting',
      customerId: 'customerId',
      fatherFirstName: 'fatherFirstName',
      fatherMiddleName: 'fatherMiddleName',
      fatherLastName: 'fatherLastName',
      motherFirstName: 'motherFirstName',
      motherMiddleName: 'motherMiddleName',
      motherLastName: 'motherLastName',
      guardianFirstName: 'guardianFirstName',
      guardianMiddleName: 'guardianMiddleName',
      guardianLastName: 'guardianLastName',
      entityFirstName: 'entityFirstName',
      entitySecondName: 'entitySecondName',
      entityThirdName: 'entityThirdName',
      entityLastName: 'entityLastName',
      organizationName: 'organizationName',
      directorName: 'directorName',
      din: 'din',
      cin: 'cin',
      leiNo: 'leiNo',
      voterId: 'voterId',
      passportNo: 'passportNo',
      drivingLicenseNo: 'drivingLicenseNo',
      nprId: 'nprId',
      nrega: 'nrega',
      documentId: 'documentId',
      telephoneResidence: 'telephoneResidence',
      telephoneOffice: 'telephoneOffice',
      landlineNo: 'landlineNo',
      alternateNo: 'alternateNo',
      branchCode: 'branchCode',
      accountStatus: 'accountStatus',
      accOrCustomerVintage: 'accOrCustomerVintage',
      residingGeography: 'residingGeography',
    };
  }

  public responseKeyMap(): Record<keyof RiskProfileApiResponseDataType, keyof RiskProfileResponseDataType> {
    return {
      RiskProfileResponse: 'success',
      error: 'error',
      message: 'message',
      httpCode: 'httpCode',
      reasonCode: 'reasonCode',
    } as Record<keyof RiskProfileApiResponseDataType, keyof RiskProfileResponseDataType>;
  }

  /**
   * Token scope for Risk Profile: "risk"
   */
  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.RISK_PROFILE;
  }

  /**
   * Token endpoint for Risk Profile
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.RISK_PROFILE;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.RISK_PROFILE_TOKEN;
  }

  /**
   * API endpoint for Risk Profile
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.RISK_PROFILE;
  }

  public get defaultRequestData(): Partial<RiskProfileRequestDataType> {
    return {
      countryCode: 'IN',
      nationality: 'IN',
      residingCountry: 'India',
      countryOfTaxation: 'IN',
      placeOfIncorporation: 'IN',
      nre: 'Non NRE',
      modeOfACopening: 'Offline',
      modeOfOperations: 'Singly',
      isIndividual: 'N',
      isExisting: 'N',
      politicallyExposedPerson: 'NO',
      relatedToPEPpersons: 'NO',
      beneficialOwnership: 'NO',
    };
  }

  public processRequestBeforeQuery(data: Partial<RiskProfileApiRequestDataType>): Record<string, unknown> {
    const originalData = data as unknown as RiskProfileRequestDataType;

    return {
      fatherLastName: originalData.fatherLastName || '',
      residingGeography: originalData.residingGeography || '',
      din: originalData.din || '',
      emailId: originalData.emailId || '',
      placeOfIncorporation: originalData.placeOfIncorporation || 'IN',
      industryCode: originalData.industryCode || '',
      motherMiddleName: originalData.motherMiddleName || '',
      occupationType: originalData.occupationType || '',
      customerType: '',
      revenue: originalData.revenue || '',
      entityThirdName: originalData.entityThirdName || '',
      fatherFirstName: originalData.fatherFirstName || '',
      directorName: originalData.directorName || '',
      productsAndServices: originalData.productsAndServices || '',
      voterId: originalData.voterId || '',
      addressLine1: originalData.addressLine1,
      addressLine2: originalData.addressLine2 || '',
      pan: originalData.pan || '',
      alternateNo: originalData.alternateNo || '',
      nre: originalData.nre || 'Non NRE',
      countryOfTaxation: originalData.countryOfTaxation || 'IN',
      pincode: originalData.pincode,
      organizationName: originalData.organizationName || '',
      aadhaarNo: originalData.aadhaarNo || '',
      accOrCustomerVintage: originalData.accOrCustomerVintage || '',
      telephoneResidence: originalData.telephoneResidence || '',
      branchCode: originalData.branchCode || '',
      firstName: originalData.firstName,
      motherFirstName: originalData.motherFirstName || '',
      nationality: originalData.nationality || 'IN',
      stateCode: originalData.stateCode,
      lastName: originalData.lastName || '.',
      guardianFirstName: originalData.guardianFirstName || '',
      cityCode: originalData.cityCode,
      cin: originalData.cin || '',
      fatherMiddleName: originalData.fatherMiddleName || '',
      isIndividual: originalData.isIndividual || 'N',
      guardianLastName: originalData.guardianLastName || '',
      leiNo: originalData.leiNo || '',
      accountStatus: originalData.accountStatus || '',
      dateOfIncorporation: originalData.dateOfIncorporation || '',
      drivingLicenseNo: originalData.drivingLicenseNo || '',
      gstn: originalData.gstn || '',
      countryCode: originalData.countryCode || 'IN',
      motherLastName: originalData.motherLastName || '',
      entityLastName: originalData.entityLastName || '',
      relatedToPEPpersons: originalData.relatedToPEPpersons || 'NO',
      customerId: originalData.customerId || '',
      networth: originalData.networth || '',
      entitySecondName: originalData.entitySecondName || '',
      monthlyIncome: originalData.monthlyIncome || '',
      landlineNo: originalData.landlineNo || '',
      passportNo: originalData.passportNo || '',
      guardianMiddleName: originalData.guardianMiddleName || '',
      isExisting: originalData.isExisting || 'N',
      telephoneMobile: originalData.telephoneMobile,
      politicallyExposedPerson: originalData.politicallyExposedPerson || 'NO',
      nprId: originalData.nprId || '',
      modeOfACopening: originalData.modeOfACopening || 'Offline',
      dateOfBirth: originalData.dateOfBirth,
      telephoneOffice: originalData.telephoneOffice || '',
      beneficialOwnership: originalData.beneficialOwnership || 'NO',
      modeOfOperations: originalData.modeOfOperations || 'Singly',
      entityFirstName: originalData.entityFirstName || '',
      typeOfLegalEntity: originalData.typeOfLegalEntity || '',
      nrega: originalData.nrega || '',
      documentId: originalData.documentId || '',
      residingCountry: originalData.residingCountry || 'India',
    };
  }

  public transposeRequest(data: Partial<RiskProfileRequestDataType>): Partial<RiskProfileApiRequestDataType> {
    return data as unknown as Partial<RiskProfileApiRequestDataType>;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as RiskProfileApiResponseDataType;
    const response = apiResponse.RiskProfileResponse;
    const responseData = response?.data;

    return {
      success: response?.success || false,
      errorCode: response?.errorCode || null,
      message: response?.message || null,
      customerId: responseData?.customerId || '',
      isError: responseData?.isError || false,
      errorMsg: responseData?.errorMsg || null,
      name: responseData?.name || '',
      riskLevel: responseData?.riskLevel || '',
      score: responseData?.score || 0,
      riskPerformCustomerDetailsList: responseData?.riskPerformCustomerDetailsList || [],
      messages: responseData?.msg || [],
      error: apiResponse.error,
      httpCode: apiResponse.httpCode,
      reasonCode: apiResponse.reasonCode,
    };
  }

  public transposeResponse(data: Record<string, unknown>): Partial<RiskProfileResponseDataType> {
    return data as Partial<RiskProfileResponseDataType>;
  }
}
