import { validator } from '@ioc:Adonis/Core/Validator';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';

import Env from '@ioc:Adonis/Core/Env';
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

  protected transpose(data: Record<string, unknown>, keyMap: Record<string, unknown>): Record<string, unknown> {
    return _.mapKeys(data, (_value, key) => _.get(keyMap, key, key));
  }

  public transposeRequest(data: Partial<RDI>): Partial<ARDI> {
    return this.transpose(data, this.requestKeyMap()) as Partial<ARDI>;
  }

  public transposeResponse(data: Partial<ARDO>): Partial<RDO> {
    return this.transpose(data, this.responseKeyMap()) as Partial<RDO>;
  }

  public get apiBaseUrl(): string {
    return Utils.isProduction() ? 'https://api-in.mixpanel.com' : 'https://api-in.mixpanel.com';
  }

  public get username(): string {
    return Env.get('MP_USERNAME');
  }

  public get password(): string {
    return '';
  }

  public get projectId(): number {
    return Env.get('MP_PROJECT_ID');
  }

  private get authToken(): string {
    return btoa(`${this.username}:${this.password}`);
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('/');
  }

  public async query(data: Record<string, unknown>): Promise<AxiosResponse> {
    try {
      const options = {
        headers: {
          authorization: `Basic ${this.authToken}`,
          'Content-Type': 'application/json',
        },
      };

      return await axios.post(this.apiEndpointUrl, [data], options);
    } catch (error) {
      return error.response;
    }
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
    return data;
  }

  public async call(data: Partial<RDI>): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    data = await this.validate(data);
    const requestTransposed = this.transposeRequest(data);
    const requestData = this.processRequestBeforeQuery(requestTransposed);
    const hrStart = process.hrtime.bigint();
    const response = await this.query(requestData);
    const hrEnd = process.hrtime.bigint();

    let responseTransposed = {};
    let responseRaw = '';

    if (response?.data) {
      responseRaw = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      if (typeof response.data === 'string') {
        responseTransposed = {};
      } else {
        responseTransposed = this.transposeResponse(response.data);
      }
    }

    return {
      requestRaw: JSON.stringify(requestData),
      responseRaw,
      response: responseTransposed,
      responseTime: Utils.ms(hrStart, hrEnd),
    };
  }
}
