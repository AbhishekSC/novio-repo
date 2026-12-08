import Base from '../Base';
import Validator from './Validator';

export type GenerateTokenRequestDataType = {
  prospectId: string;
  redirectUrl?: string;
  attributes?: Partial<{
    customerId: string;
    amount: string;
    journeyType: string;
  }>;
};

type GenerateTokenApiRequestDataType = {
  prospect_id: string;
  redirect_url?: string;
  attributes: Partial<{
    customerId: string;
  }>;
};
export type GenerateTokenResponseType = Partial<{ token: string; encrypted: string }>;

type GenerateTokenApiResponseType = Partial<{ token: string; encrypted: string }>;

export default class DcbGenerateToken extends Base<
  GenerateTokenRequestDataType,
  GenerateTokenApiRequestDataType,
  GenerateTokenApiResponseType,
  GenerateTokenResponseType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof GenerateTokenRequestDataType, keyof GenerateTokenApiRequestDataType> {
    return {
      prospectId: 'prospect_id',
      redirectUrl: 'redirect_url',
      attributes: 'attributes',
    };
  }

  public responseKeyMap(): Record<keyof GenerateTokenApiResponseType, keyof GenerateTokenResponseType> {
    return {
      token: 'token',
      encrypted: 'encrypted',
    };
  }

  public get serviceEndpoint(): string {
    return 's2s/api/user/sso';
  }
}
