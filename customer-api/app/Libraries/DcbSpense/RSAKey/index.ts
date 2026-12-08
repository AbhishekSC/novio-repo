import axios, { AxiosResponse } from 'axios';
import Utils from 'App/Utils/Utils';

export type RsaKeyResponseDataType = {
  [key: string]: { kid: string; public: string; expiry: string };
};

export class RsaKey {
  public get serviceEndpoint(): string {
    return 'api/network/keys';
  }

  public get apiBaseUrl(): string {
    return Utils.isProduction() ? 'https://cbp-api.dcb.bank.in' : 'https://uat2cbp.dcbbank.com';
  }

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('/');
  }

  public async call(): Promise<AxiosResponse<RsaKeyResponseDataType>> {
    try {
      const options = {
        timeout: this.timeout,
      };
      return axios.get(this.apiEndpointUrl, options);
    } catch (error) {
      return error.response;
    }
  }

  public get timeout(): number {
    return 10000;
  }
}
