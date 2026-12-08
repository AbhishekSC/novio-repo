import Base, { DeepPartial } from '../Base';
import Validator from './Validator';
import { IobTokenStepEnum } from '../../contracts/enum';
import { ISG_TOKEN_SCOPES, ISG_TOKEN_ENDPOINTS } from '../../contracts/constant';

export type DedupeRequestDataType = {
  customerId: string;
  tokenId: string;
};

type DedupeApiRequestDataType = DedupeRequestDataType;

export type DedupeResponseDataType = {
  result: 'S' | 'F';
  errCode?: string;
  msg?: Array<{ respCode: string; respDesc: string }>;
  tokenId?: string | null;
};

type DedupeApiResponseDataType = DedupeResponseDataType;

export default class DedupeService extends Base<
  DedupeRequestDataType,
  DedupeApiRequestDataType,
  DedupeApiResponseDataType,
  DedupeResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'dedupeCheck';
  }

  public get apiRequestName(): string {
    return 'isgCBSService:ReqDedupeCBSUser';
  }

  public get apiResponseName(): string {
    return 'isgCBSService:ResDedupeCBSUser';
  }

  public get tokenScope(): string {
    return ISG_TOKEN_SCOPES.DEDUPE;
  }

  public get tokenEndpointPath(): string {
    return ISG_TOKEN_ENDPOINTS.DEDUPE;
  }

  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.ISG_DEDUPE_TOKEN;
  }

  public requestKeyMap(): Record<keyof DedupeRequestDataType, keyof DedupeApiRequestDataType> {
    return {
      customerId: 'customerId',
      tokenId: 'tokenId',
    };
  }

  public responseKeyMap(): Record<keyof DedupeApiResponseDataType, keyof DedupeResponseDataType> {
    return {
      result: 'result',
      errCode: 'errCode',
      msg: 'msg',
      tokenId: 'tokenId',
    };
  }

  public get defaultRequestData(): DeepPartial<DedupeRequestDataType> {
    return {};
  }
}
