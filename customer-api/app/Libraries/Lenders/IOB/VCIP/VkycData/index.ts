import Base from '../Base';
import Validator from './Validator';

export type VkycDataRequestDataType = {
  applicationReferenceNo: string;
  serviceType: string;
  customerMobileNumber: string;
  email?: string;
  customerName: {
    title: string;
    firstName: string;
    middleName?: string;
    lastName: string;
    nameAsPerPan: string;
    nameAsperAadhar: string;
    dateOfBirth: string;
    gender: string;
  };
  fatherName: string;
  motherName: string;
  maritalStatus: string;
  spouseName?: string;
  occupation: string;
  annualIncome?: string;
  incomeProof?: string;
  customerPermanentAddress: {
    address1: string;
    address2?: string;
    address3?: string;
    city: string;
    state: string;
    country: string;
    pincode: string;
  };
  customerCommunicationAddress: {
    address1: string;
    address2?: string;
    address3?: string;
    city: string;
    state: string;
    country: string;
    pincode: string;
    sameAsPermanentAddress: 'Y' | 'N';
    proofOfCommunicationAddress?: string;
  };
  panNo: string;
  isNSDLVarified: 'Y' | 'N';
  aadharDetails: {
    name: string;
    dob: string;
    refNumber: string;
    address: string;
    photobase64: string;
    txnno?: string;
    pdfbase64?: string;
  };
  anyAdditionalDoc?: {
    document?: string;
  };
  passportNumber?: string;
  cityCode: string;
  countryCode: string;
  isIndividual?: 'Y' | 'N';
  residingCountry: string;
  residingGeography: string;
  networth: string;
  nre: string;
  politicallyExposedPerson: string;
  relatedToPEPerson: string;
  accorCustomerVintage?: string;
  productsAndServices?: string;
  accountStatus?: string;
  monthlyIncome: string;
  isExisting: 'Y' | 'N';
  nationality: string;
  modeOfACopening: string;
  soleProprietoryDetails?: {
    nameOfEntity: string;
    GSTNumber: string;
    address1: string;
    address2?: string;
    address3?: string;
    city: string;
    state: string;
    country: string;
    pincode: string;
    URCDocument: string;
    dateOfIncorporation: string;
    revenue: string;
    industryCode: string;
    typeOfLegalEntity: string;
    placeOfIncorporation: string;
    beneficialOwnership: string;
    modeOfOperations: string;
  };
  ckycDetails: {
    isCkycDone: 'Y' | 'N';
    ckycNumber?: string;
    ckycPhoto?: string;
  };
};

type VkycDataApiRequestDataType = VkycDataRequestDataType;

export type VkycDataResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  token: string;
  referenceNumber: string;
};

type VkycDataApiResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  token: string;
  referenceNumber: string;
};

export default class VkycDataService extends Base<
  VkycDataRequestDataType,
  VkycDataApiRequestDataType,
  VkycDataApiResponseDataType,
  VkycDataResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'vkycdata/v1';
  }

  public requestKeyMap(): Record<keyof VkycDataRequestDataType, keyof VkycDataApiRequestDataType> {
    return {
      applicationReferenceNo: 'applicationReferenceNo',
      serviceType: 'serviceType',
      customerMobileNumber: 'customerMobileNumber',
      email: 'email',
      customerName: 'customerName',
      fatherName: 'fatherName',
      motherName: 'motherName',
      maritalStatus: 'maritalStatus',
      spouseName: 'spouseName',
      occupation: 'occupation',
      annualIncome: 'annualIncome',
      incomeProof: 'incomeProof',
      customerPermanentAddress: 'customerPermanentAddress',
      customerCommunicationAddress: 'customerCommunicationAddress',
      panNo: 'panNo',
      isNSDLVarified: 'isNSDLVarified',
      aadharDetails: 'aadharDetails',
      anyAdditionalDoc: 'anyAdditionalDoc',
      passportNumber: 'passportNumber',
      cityCode: 'cityCode',
      countryCode: 'countryCode',
      isIndividual: 'isIndividual',
      residingCountry: 'residingCountry',
      residingGeography: 'residingGeography',
      networth: 'networth',
      nre: 'nre',
      politicallyExposedPerson: 'politicallyExposedPerson',
      relatedToPEPerson: 'relatedToPEPerson',
      accorCustomerVintage: 'accorCustomerVintage',
      productsAndServices: 'productsAndServices',
      accountStatus: 'accountStatus',
      monthlyIncome: 'monthlyIncome',
      isExisting: 'isExisting',
      nationality: 'nationality',
      modeOfACopening: 'modeOfACopening',
      soleProprietoryDetails: 'soleProprietoryDetails',
      ckycDetails: 'ckycDetails',
    };
  }

  public responseKeyMap(): Record<keyof VkycDataApiResponseDataType, keyof VkycDataResponseDataType> {
    return {
      status: 'status',
      responseCode: 'responseCode',
      responseMessage: 'responseMessage',
      token: 'token',
      referenceNumber: 'referenceNumber',
    };
  }

  public get defaultRequestData(): Partial<VkycDataRequestDataType> {
    return {
      isIndividual: 'Y',
    };
  }
}
