import { randomUUID } from 'node:crypto';
import CommonHelper from '#helpers/common';
import axios, { type AxiosResponse } from 'axios';
import _ from 'lodash';

// Faithful port of customer-api's App/Libraries/Hubble/Base.ts, minus the
// AdonisJS-v5 IoC validator plumbing (each caller now validates with vine
// directly, same as the EdenRed/QwikCilver ports).
export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw: string;
  responseRaw: string;
  response?: Partial<RDO>;
  responseTime: number;
  xRequestId: string;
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

  public get defaultRequestData(): ApiRequestDataDefault<RDI> {
    return {};
  }

  public updateDefaultData(data: Partial<RDI>): Partial<RDI> {
    for (const [key, value] of Object.entries(this.defaultRequestData)) {
      data[key as keyof RDI] = data[key as keyof RDI] ? data[key as keyof RDI] : (value as RDI[keyof RDI]);
    }
    return data;
  }

  public transposeRequest(data: Partial<RDI>): Partial<ARDI> {
    return this.transpose(data, this.requestKeyMap()) as Partial<ARDI>;
  }

  public transposeResponse(data: Partial<ARDO>): Partial<RDO> {
    return this.transpose(data, this.responseKeyMap()) as Partial<RDO>;
  }

  private transpose(data: Record<string, unknown>, keyMap: Record<string, unknown>): Record<string, unknown> {
    return _.mapKeys(data, (_value, key) => _.get(keyMap, key, key));
  }

  public get apiBaseUrl(): string {
    return CommonHelper.isProduction() ? 'https://api.myhubble.money' : 'https://api.dev.myhubble.money';
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('/');
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  public processResponseAfterTranspose(data: Partial<RDO>): Partial<RDO> {
    return data;
  }

  public async postQuery(
    data: string,
    authToken?: string,
  ): Promise<{ response: AxiosResponse | undefined; xRequestId: string }> {
    const xRequestId = randomUUID();
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-REQUEST-ID': xRequestId,
      };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      const response = await axios.post(this.apiEndpointUrl, data, { headers, timeout: this.timeout });
      return { response, xRequestId };
    } catch (error: any) {
      return { response: error.response, xRequestId };
    }
  }

  public prepareRequestBodyData(data: Record<string, unknown>): string {
    return JSON.stringify(data);
  }

  public get timeout(): number {
    return 10000;
  }

  public async call(data: Partial<RDI>, authToken?: string): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    const requestTransposed = this.transposeRequest(data);
    const requestRaw = this.prepareRequestBodyData(requestTransposed);
    const hrStart = process.hrtime.bigint();
    const { response, xRequestId } = await this.postQuery(requestRaw, authToken);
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
      requestRaw,
      responseRaw,
      response: responseTransposed,
      responseTime: CommonHelper.ms(hrStart, hrEnd),
      xRequestId,
    };
  }
}
