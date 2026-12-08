import Base from '../Base';
import Validator from './Validator';

export type VkycStatusRequestDataType = {
  token: string;
  referenceNo: string;
};

type VkycStatusApiRequestDataType = VkycStatusRequestDataType;

export type VkycStatusResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  token: string;
  negativeScreeningResult: Record<string, unknown>;
  riskProfilingResult: Record<string, unknown>;
  kYCverificationDate?: string;
  kYCVerificationName?: string;
  kYCVerificationBranch?: string;
  kYCVerificationEmployeeCode?: string;
  kYCVerificationDesignation?: string;
  makerId?: string;
};

type VkycStatusApiResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  token: string;
  negativeScreeningResult: Record<string, unknown>;
  riskProfilingResult: Record<string, unknown>;
  kYCverificationDate?: string;
  kYCVerificationName?: string;
  kYCVerificationBranch?: string;
  kYCVerificationEmployeeCode?: string;
  kYCVerificationDesignation?: string;
  makerId?: string;
};

export default class VkycStatusService extends Base<
  VkycStatusRequestDataType,
  VkycStatusApiRequestDataType,
  VkycStatusApiResponseDataType,
  VkycStatusResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'status/v1';
  }

  public requestKeyMap(): Record<keyof VkycStatusRequestDataType, keyof VkycStatusApiRequestDataType> {
    return {
      token: 'token',
      referenceNo: 'referenceNo',
    };
  }

  public responseKeyMap(): Record<keyof VkycStatusApiResponseDataType, keyof VkycStatusResponseDataType> {
    return {
      status: 'status',
      responseCode: 'responseCode',
      responseMessage: 'responseMessage',
      token: 'token',
      negativeScreeningResult: 'negativeScreeningResult',
      riskProfilingResult: 'riskProfilingResult',
      kYCverificationDate: 'kYCverificationDate',
      kYCVerificationName: 'kYCVerificationName',
      kYCVerificationBranch: 'kYCVerificationBranch',
      kYCVerificationEmployeeCode: 'kYCVerificationEmployeeCode',
      kYCVerificationDesignation: 'kYCVerificationDesignation',
      makerId: 'makerId',
    };
  }
}
