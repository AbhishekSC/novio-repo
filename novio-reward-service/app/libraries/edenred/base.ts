import env from '#start/env';
import CommonHelper from '#helpers/common';
import axios, { type AxiosResponse } from 'axios';
import _ from 'lodash';

// Faithful port of customer-api's App/Libraries/Edenred/Base.ts, minus the
// AdonisJS-v5 IoC validator plumbing (each caller now validates with vine
// directly, same as everywhere else in this service).
export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw: string;
  responseRaw: string;
  response?: Partial<RDO>;
  responseTime: number;
};

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = Partial<ARDI>;

export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
> {
  public abstract requestKeyMap(): Record<keyof RDI, keyof ARDI>;

  public abstract responseKeyMap(): Record<keyof ARDO, keyof RDO>;

  public abstract get serviceEndpoint(): string;

  public abstract get apiBaseUrl(): string;

  public abstract get serviceHeaderContentType(): string;

  public get productAssetsOrderNumber(): string {
    return env.get('EDENRED_PRODUCT_ASSETS_ORDER_NUMBER');
  }

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('/');
  }

  public processResponseAfterTranspose(data: Partial<RDO>): Partial<RDO> {
    return data;
  }

  public get defaultRequestData(): ApiRequestDataDefault<RDI> {
    return {};
  }

  public updateDefaultData(data: Partial<RDI>): Partial<RDI> {
    for (const [key, value] of Object.entries(this.defaultRequestData)) {
      data[key as keyof RDI] = data[key as keyof RDI] ? data[key as keyof RDI] : (value as RDI[keyof RDI]);
    }
    return data;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  private transpose(data: Record<string, unknown>, keyMap: Record<string, unknown>): Record<string, unknown> {
    return _.mapKeys(data, (_value, key) => _.get(keyMap, key, key));
  }

  public transposeResponse(data: Partial<ARDO>): Partial<RDO> {
    return this.transpose(data, this.responseKeyMap()) as Partial<RDO>;
  }

  public transposeRequest(data: Partial<RDI>): Partial<ARDI> {
    return this.transpose(data, this.requestKeyMap()) as Partial<ARDI>;
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): string {
    return JSON.stringify(data);
  }

  public async postQuery(
    data: string,
    headers: Record<string, string>,
    authToken?: string,
  ): Promise<AxiosResponse | undefined> {
    try {
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      return await axios.post(this.apiEndpointUrl, data, {
        headers: { ...headers, 'Content-Type': this.serviceHeaderContentType },
      });
    } catch (error: any) {
      return error.response;
    }
  }

  public async call(
    data: Partial<RDI>,
    headers: Record<string, string>,
    authToken?: string,
  ): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    const requestTransposed = this.transposeRequest(data);
    const requestData = this.processRequestBeforeQuery(requestTransposed);
    const hrStart = process.hrtime.bigint();
    const response = await this.postQuery(requestData, headers, authToken);
    const hrEnd = process.hrtime.bigint();

    let responseRaw = '';
    let responseTransposed = {};
    if (response?.data) {
      responseRaw = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      if (typeof response.data !== 'string') {
        responseTransposed = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseTransposed);
        responseTransposed = this.processResponseAfterTranspose(responseTransposed);
      }
    }

    return {
      requestRaw: requestData,
      responseRaw,
      response: responseTransposed,
      responseTime: CommonHelper.ms(hrStart, hrEnd),
    };
  }
}
