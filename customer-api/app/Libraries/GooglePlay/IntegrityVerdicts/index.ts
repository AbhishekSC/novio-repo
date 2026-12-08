import { GooglePlayVerdictsResponseType } from 'Contracts/types/DeviceSecurity';
import Base from '../Base';
import Validator from './Validator';

export type IntegrityVerdictsRequestDataType = {
  integrityToken: string;
};

type IntegrityVerdictsApiRequestDataType = {
  integrity_token: string;
};

type IntegrityVerdictsResponseDataType = GooglePlayVerdictsResponseType;

export type IntegrityVerdictsApiResponseDataType = GooglePlayVerdictsResponseType;

export default class IntegrityVerdictsService extends Base<
  IntegrityVerdictsRequestDataType,
  IntegrityVerdictsApiRequestDataType,
  IntegrityVerdictsApiResponseDataType,
  IntegrityVerdictsResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof IntegrityVerdictsRequestDataType, keyof IntegrityVerdictsApiRequestDataType> {
    return {
      integrityToken: 'integrity_token',
    };
  }

  public responseKeyMap(): Record<keyof IntegrityVerdictsApiResponseDataType, keyof IntegrityVerdictsResponseDataType> {
    return {
      tokenPayloadExternal: 'tokenPayloadExternal',
    };
  }

  public get serviceEndpoint(): string {
    return `${this.packageName}:decodeIntegrityToken`;
  }
}
