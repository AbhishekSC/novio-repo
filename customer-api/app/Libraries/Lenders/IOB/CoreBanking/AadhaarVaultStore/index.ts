import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

export type AadhaarVaultStoreRequestDataType = {
  aadhaarNo: string;
  transactionId: string;
  userId?: string;
};

type AadhaarVaultStoreApiRequestDataType = {
  Aadharno: string;
  txn: string;
  userid: string;
};

export type AadhaarVaultStoreResponseDataType = {
  Stresp: {
    retcode: string;
    status: string;
    txn: string;
    refno: string;
  };
};

type AadhaarVaultStoreApiResponseDataType = {
  Stresp: {
    retcode: string;
    status: string;
    txn: string;
    refno: string;
  };
};

export default class AadhaarVaultStoreService extends Base<
  AadhaarVaultStoreRequestDataType,
  AadhaarVaultStoreApiRequestDataType,
  AadhaarVaultStoreApiResponseDataType,
  AadhaarVaultStoreResponseDataType
> {
  constructor() {
    super(Validator);
  }

  /**
   * Token scope for Aadhaar Vault Store: "store"
   */
  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.AADHAAR_VAULT_STORE;
  }

  /**
   * Token endpoint for Aadhaar Vault Store
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.AADHAAR_VAULT_STORE;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.AADHAAR_VAULT_STORE_TOKEN;
  }

  /**
   * API endpoint for Aadhaar Vault Store
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.AADHAAR_VAULT_STORE;
  }

  public requestKeyMap(): Record<keyof AadhaarVaultStoreRequestDataType, keyof AadhaarVaultStoreApiRequestDataType> {
    return {
      aadhaarNo: 'Aadharno',
      transactionId: 'txn',
      userId: 'userid',
    };
  }

  public responseKeyMap(): Record<keyof AadhaarVaultStoreApiResponseDataType, keyof AadhaarVaultStoreResponseDataType> {
    return {
      Stresp: 'Stresp',
    };
  }

  public get defaultRequestData(): Partial<AadhaarVaultStoreRequestDataType> {
    return {
      userId: 'esb',
    };
  }

  public processRequestBeforeQuery(data: Partial<AadhaarVaultStoreApiRequestDataType>): Record<string, unknown> {
    return {
      Request: {
        Aadharno: data.Aadharno,
        txn: data.txn,
        userid: data.userid,
      },
    };
  }
}
