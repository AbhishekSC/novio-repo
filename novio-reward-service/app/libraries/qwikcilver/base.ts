import crypto from 'node:crypto';
import env from '#start/env';
import CommonHelper from '#helpers/common';
import axios, { type AxiosResponse } from 'axios';
import _ from 'lodash';
import { DateTime } from 'luxon';

// Faithful port of customer-api's App/Libraries/Qwikcilver/Base.ts, minus the
// AdonisJS-v5 IoC validator plumbing (each caller now builds well-typed
// payloads directly, same as the EdenRed port).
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

  private apiClientSecretKey(): string {
    return env.get('QWIKCILVER_CONSUMER_SECRET_KEY').release();
  }

  public get apiBaseUrl(): string {
    return CommonHelper.isProduction() ? 'https://extapi12.woohoo.in' : 'https://sandbox.woohoo.in';
  }

  public get isSignatureRequired(): boolean {
    return false;
  }

  public get isCreatedAtClientRequired(): boolean {
    return false;
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('/');
  }

  /**
   * Sorts the parameters according to the ASCII table.
   */
  private sortObject(object: any): any {
    let sortedObj: any;
    const keys = Object.keys(object);
    if (object instanceof Array) {
      sortedObj = [];
    } else {
      sortedObj = {};
    }

    keys.sort(function (key1, key2) {
      if (key1 < key2) {
        return -1;
      }
      if (key1 > key2) {
        return 1;
      }
      return 0;
    });

    for (const index in keys) {
      const key = keys[index];
      if (typeof object[key] === 'object') {
        if (object[key] instanceof Array) {
          sortedObj[key] = this.sortObject(object[key]);
        }
        sortedObj[key] = this.sortObject(object[key]);
      } else {
        sortedObj[key] = object[key];
      }
    }
    return sortedObj;
  }

  public buildBaseString(method: string, url: string, requestBody?: Record<string, unknown>): string {
    const processedUrl = encodeURIComponent(url);

    let baseString = `${method}&${processedUrl}`;

    if (requestBody && Object.keys(requestBody).length > 0) {
      const sortedBody = this.sortObject(requestBody);
      const requestData = encodeURIComponent(JSON.stringify(sortedBody));
      baseString = `${method}&${processedUrl}&${requestData}`;
    }
    return baseString;
  }

  public generateSignature(method: string, url: string, body?: Record<string, unknown>): string {
    return crypto
      .createHmac('sha512', this.apiClientSecretKey())
      .update(this.buildBaseString(method, url, body))
      .digest('hex');
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  public processResponseAfterTranspose(data: Partial<RDO>): Partial<RDO> {
    return data;
  }

  public async postQuery(data: string, authToken?: string): Promise<AxiosResponse | undefined> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      if (this.isCreatedAtClientRequired) {
        headers['dateAtClient'] = DateTime.now().toISO() || '';
      }
      if (this.isSignatureRequired) {
        headers['signature'] = this.generateSignature('POST', this.apiEndpointUrl, JSON.parse(data));
      }
      return await axios.post(this.apiEndpointUrl, data, { headers, timeout: this.timeout });
    } catch (error: any) {
      return error.response;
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
    const response = await this.postQuery(requestRaw, authToken);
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
    };
  }
}
