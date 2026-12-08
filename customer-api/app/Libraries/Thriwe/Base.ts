import { validator } from '@ioc:Adonis/Core/Validator';
import Config from '@ioc:Adonis/Core/Config';

import _ from 'lodash';

import axios, { AxiosHeaders, AxiosResponse } from 'axios';
import Utils from 'App/Utils/Utils';
import { ThriweApiConfig } from './contract/types';
import { HttpMethodEnum } from 'Contracts/enums/Core';

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw: string;
  responseRaw: string;
  response: Partial<RDO>;
  responseTime: number;
};

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = Partial<ARDI>;

export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
> {
  private defaultResponseData = {};

  public abstract get httpMethod(): HttpMethodEnum;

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

  protected transpose(data: Record<string, unknown>, keyMap: Record<string, unknown>): Record<string, unknown> {
    return _.mapKeys(data, (_value, key) => _.get(keyMap, key, key));
  }

  public get apiBaseUrl(): string {
    return Utils.isProduction()
      ? 'https://india-api-gateway.thriwe.com'
      : 'https://staging-india-api-gateway.thriwe.com';
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('/');
  }

  private get apiHeaders(): AxiosHeaders {
    const thriweApiConfig = Config.get('thriwe') as ThriweApiConfig;

    return {
      'Content-Type': 'application/json',
      'X-Api-Key': thriweApiConfig.apiKey,
      'project-code': thriweApiConfig.projectCode,
    } as unknown as AxiosHeaders;
  }

  public async query(data: Record<string, unknown>): Promise<AxiosResponse> {
    try {
      const requestData = this.httpMethod === HttpMethodEnum.GET ? { params: data } : { data };

      return axios.request({
        url: this.apiEndpointUrl,
        method: this.httpMethod,
        headers: this.apiHeaders,
        ...requestData,
      });
    } catch (error) {
      return error.response;
    }
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
    return data;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  public processResponseAfterTranspose(data: Partial<RDO>): Partial<RDO> {
    return data;
  }

  public async call(data: Partial<RDI>): Promise<ApiResponseData<RDO>> {
    await Utils.addRandomDelay();
    data = this.updateDefaultData(data);
    data = await this.validate(data);
    const requestTransposed = this.transposeRequest(data);
    const requestData = this.processRequestBeforeQuery(requestTransposed);

    const startTime = process.hrtime.bigint();
    const response = await this.query(data);
    const endTime = process.hrtime.bigint();

    let responseRaw = '';
    let responseTransposed = this.defaultResponseData;
    if (response?.data) {
      responseRaw = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      if (typeof response.data === 'string') {
        responseTransposed = this.defaultResponseData;
      } else {
        responseTransposed = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseTransposed);
        responseTransposed = this.processResponseAfterTranspose(responseTransposed);
      }
    }
    return {
      requestRaw: JSON.stringify(requestData),
      responseRaw,
      response: responseTransposed,
      responseTime: Utils.ms(startTime, endTime),
    };
  }
}
