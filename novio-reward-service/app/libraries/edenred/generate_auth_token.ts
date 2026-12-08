import axios, { type AxiosResponse } from 'axios';
import CommonHelper from '#helpers/common';
import Base from '#libraries/edenred/base';

export type GenerateAuthTokenRequestDataType = {
  clientSecret: string;
  grantType: string;
  scope: string;
  clientId: string;
};
type GenerateAuthTokenApiRequestDataType = {
  client_secret: string;
  grant_type: string;
  scope: string;
  client_id: string;
};

export type GenerateAuthTokenResponseType = {
  accessToken: string;
  expiresIn: number;
  tokenType: string;
  scope: string;
};

type GenerateAuthTokenApiResponseType = {
  access_token: string;
  expires_in: number;
  token_type: string;
  scope: string;
};

export default class GenerateAuthToken extends Base<
  GenerateAuthTokenRequestDataType,
  GenerateAuthTokenApiRequestDataType,
  GenerateAuthTokenApiResponseType,
  GenerateAuthTokenResponseType
> {
  public requestKeyMap(): Record<keyof GenerateAuthTokenRequestDataType, keyof GenerateAuthTokenApiRequestDataType> {
    return {
      clientSecret: 'client_secret',
      grantType: 'grant_type',
      scope: 'scope',
      clientId: 'client_id',
    };
  }

  public responseKeyMap(): Record<keyof GenerateAuthTokenApiResponseType, keyof GenerateAuthTokenResponseType> {
    return {
      access_token: 'accessToken',
      expires_in: 'expiresIn',
      token_type: 'tokenType',
      scope: 'scope',
    };
  }

  public get serviceEndpoint(): string {
    return 'connect/token';
  }

  public get apiBaseUrl(): string {
    return CommonHelper.isProduction() ? 'https://sso.edenred.io' : 'https://sso.sbx.edenred.io';
  }

  public get serviceHeaderContentType(): string {
    return 'application/x-www-form-urlencoded';
  }

  public async postQuery(
    data: string,
    headers: Record<string, string>,
    authToken?: string,
  ): Promise<AxiosResponse | undefined> {
    try {
      const requestPayload = new URLSearchParams(JSON.parse(data));
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      return await axios.post(this.apiEndpointUrl, requestPayload, {
        headers: { ...headers, 'Content-Type': this.serviceHeaderContentType },
      });
    } catch (error: any) {
      return error.response;
    }
  }
}
