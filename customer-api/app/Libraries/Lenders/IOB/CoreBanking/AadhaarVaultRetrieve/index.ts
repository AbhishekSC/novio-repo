import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

// Internal Request Data Type (what our application uses)
export type AadhaarVaultRetrieveRequestDataType = {
  requestReference: string;
  txn: string;
  userId?: string;
  referenceType: string;
};

// API Request Data Type (what IOB API expects)
type AadhaarVaultRetrieveApiRequestDataType = {
  reqref: string;
  txn: string;
  userid: string;
  reftype: string;
};

// Internal Response Data Type (what our application uses)
export type AadhaarVaultRetrieveResponseDataType = {
  Rtresp: {
    retcode: string;
    status: string;
    txn: string;
    reftype: string;
    Aadhaarno: string;
    refno: string;
    retm: string;
  };
};

// API Response Data Type (what IOB API returns)
type AadhaarVaultRetrieveApiResponseDataType = {
  Rtresp: {
    retcode: string;
    status: string;
    txn: string;
    reftype: string;
    Aadhaarno: string;
    refno: string;
    retm: string;
  };
};

export default class AadhaarVaultRetrieveService extends Base<
  AadhaarVaultRetrieveRequestDataType,
  AadhaarVaultRetrieveApiRequestDataType,
  AadhaarVaultRetrieveApiResponseDataType,
  AadhaarVaultRetrieveResponseDataType
> {
  constructor() {
    super(Validator);
  }

  /**
   * Token scope for Aadhaar Vault Retrieve: "Retrieve"
   */
  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.AADHAAR_VAULT_RETRIEVE;
  }

  /**
   * Token endpoint for Aadhaar Vault Retrieve
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.AADHAAR_VAULT_RETRIEVE;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.AADHAAR_VAULT_RETRIEVE_TOKEN;
  }

  /**
   * API endpoint for Aadhaar Vault Retrieve
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.AADHAAR_VAULT_RETRIEVE;
  }

  public requestKeyMap(): Record<
    keyof AadhaarVaultRetrieveRequestDataType,
    keyof AadhaarVaultRetrieveApiRequestDataType
  > {
    return {
      requestReference: 'reqref',
      txn: 'txn',
      userId: 'userid',
      referenceType: 'reftype',
    };
  }

  public responseKeyMap(): Record<
    keyof AadhaarVaultRetrieveApiResponseDataType,
    keyof AadhaarVaultRetrieveResponseDataType
  > {
    return {
      Rtresp: 'Rtresp',
    };
  }

  public get defaultRequestData(): Partial<AadhaarVaultRetrieveRequestDataType> {
    return {
      userId: 'esb',
    };
  }

  // Transform request to IOB API format
  public processRequestBeforeQuery(data: Partial<AadhaarVaultRetrieveApiRequestDataType>): Record<string, unknown> {
    return {
      Request: {
        reqref: data.reqref,
        txn: data.txn,
        userid: data.userid,
        reftype: data.reftype,
      },
    };
  }
}
