import crypto from 'crypto';
import Env from '@ioc:Adonis/Core/Env';
import { validator } from '@ioc:Adonis/Core/Validator';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';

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
  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types, @typescript-eslint/no-explicit-any
  constructor(private validatorClass?: any) {
    this.validatorClass = validatorClass;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public get validator(): any {
    return this.validatorClass;
  }

  public get hasValidator(): boolean {
    return !!this.validatorClass;
  }

  public async validate(data: Partial<RDI>): Promise<Partial<RDI>> {
    if (this.hasValidator) {
      return validator.validate(new this.validator(data)) as Promise<Partial<RDI>>;
    }
    return data;
  }

  public abstract requestKeyMap(): Record<keyof RDI, keyof ARDI>;

  public abstract responseKeyMap(): Record<keyof ARDO, keyof RDO>;

  public get defaultRequestData(): ApiRequestDataDefault<RDI> {
    return {};
  }

  public updateDefaultData(data: Partial<RDI>): Partial<RDI> {
    for (const [key, value] of Object.entries(this.defaultRequestData)) {
      data[key as keyof RDI] = data[key] ? data[key] : value;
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
    return Env.get('QWIKCILVER_CONSUMER_SECRET_KEY');
  }

  public get apiBaseUrl(): string {
    return Utils.isProduction() ? 'https://extapi12.woohoo.in' : 'https://sandbox.woohoo.in';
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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private sortObject(object: any): any {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

  public async postQuery(data: string, authToken?: string): Promise<AxiosResponse> {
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
      return axios.post(this.apiEndpointUrl, data, { headers, timeout: this.timeout });
    } catch (error) {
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
    data = await this.validate(data);
    const requestTransposed = this.transposeRequest(data);
    const requestRaw = this.prepareRequestBodyData(requestTransposed);
    const hrStart = process.hrtime.bigint();
    const response = await this.postQuery(requestRaw, authToken);
    const hrEnd = process.hrtime.bigint();

    let responseRaw = '';
    let responseTransposed = {};
    if (response?.data) {
      responseRaw = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      if (typeof response.data === 'string') {
        responseTransposed = {};
      } else {
        responseTransposed = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseTransposed);
        responseTransposed = this.processResponseAfterTranspose(responseTransposed);
      }
    }

    return {
      requestRaw,
      responseRaw,
      response: responseTransposed,
      responseTime: Utils.ms(hrStart, hrEnd),
    };
  }
}
