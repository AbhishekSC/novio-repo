import { validator } from '@ioc:Adonis/Core/Validator';
import Env from '@ioc:Adonis/Core/Env';
import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';
import Utils from 'App/Utils/Utils';
import { HttpMethodEnum } from 'Contracts/enums/Core';

export type RequestMethodType = keyof typeof HttpMethodEnum;

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  response: Partial<RDO>;
  responseTime: number;
};

export default abstract class Base<RDI extends Record<string, unknown>, RDO extends Record<string, unknown>> {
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

  public get apiBaseUrl(): string {
    return Env.get('NOVIO_SCORE_API_BASE_URL');
  }

  public get apiKey(): string {
    return Env.get('NOVIO_SCORE_API_KEY');
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, 'novio-score', this.serviceEndpoint].join('/');
  }

  public async postQuery(
    data: Record<string, unknown>,
    method: RequestMethodType,
    headers: Record<string, unknown> = {},
  ): Promise<AxiosResponse> {
    try {
      const requestData = method === HttpMethodEnum.GET ? { params: data } : { data };
      const requestConfig = {
        headers: { 'Content-Type': 'application/json', ...headers },
        ...this.timeout,
      } as AxiosRequestConfig;

      return axios.request({
        url: this.apiEndpointUrl,
        method,
        ...requestData,
        ...requestConfig,
      });
    } catch (error) {
      return error.response;
    }
  }

  public get getDefaultHeader(): Record<string, string> {
    return {};
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  public async call(
    data: Partial<RDI>,
    method: RequestMethodType = HttpMethodEnum.POST,
  ): Promise<ApiResponseData<RDO>> {
    data = await this.validate(data);

    const startTime = process.hrtime.bigint();
    const apiResponse = await this.postQuery(data, method, this.getDefaultHeader);
    const endTime = process.hrtime.bigint();

    let responseTransposed = {};
    if (apiResponse?.data) {
      if (typeof apiResponse.data === 'string') {
        responseTransposed = {};
      } else {
        responseTransposed = this.processResponseBeforeTranspose(apiResponse.data);
        responseTransposed = Utils.toCamelCase(responseTransposed);
      }
    }

    return {
      response: responseTransposed,
      responseTime: Utils.ms(startTime, endTime),
    };
  }

  protected get timeout(): { timeout: number } {
    return { timeout: 0 };
  }
}
