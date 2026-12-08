import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';
import { validator } from '@ioc:Adonis/Core/Validator';
import { getOnArrivalConfig, OnArrivalApiConfig } from './contracts';

export enum HttpMethodEnum {
  POST = 'POST',
  GET = 'GET',
}

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw: string;
  responseRaw: string;
  response: Partial<RDO>;
  responseTime: number;
  statusCode: number;
};

export default abstract class Base<RDI extends Record<string, unknown>, RDO extends Record<string, unknown>> {
  protected config: OnArrivalApiConfig;

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types, @typescript-eslint/no-explicit-any
  constructor(private validatorClass?: any) {
    this.config = getOnArrivalConfig();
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

  public abstract get httpMethod(): HttpMethodEnum;

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    const baseUrl = this.config.apiBaseUrl.replace(/\/$/, '');
    return `${baseUrl}${this.serviceEndpoint}`;
  }

  public get headers(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'x-api-key': this.config.apiKey,
    };
  }

  public get timeout(): Pick<AxiosRequestConfig, 'timeout'> {
    return {
      timeout: this.config.apiTimeout,
    };
  }

  protected async postQuery(data: Record<string, unknown>): Promise<AxiosResponse> {
    try {
      const requestConfig = {
        headers: this.headers,
        ...this.timeout,
      } as AxiosRequestConfig;

      return await axios.request({
        url: this.apiEndpointUrl,
        method: this.httpMethod,
        data,
        ...requestConfig,
      });
    } catch (error) {
      if (axios.isAxiosError(error) && error.response) {
        return error.response;
      }
      throw error;
    }
  }

  public async call(data: Partial<RDI>): Promise<ApiResponseData<RDO>> {
    const hrStart = process.hrtime.bigint();

    data = await this.validate(data);

    const requestRaw = JSON.stringify(data);
    let responseRaw = '';
    let statusCode = 500;
    let response: Partial<RDO> = {};

    try {
      const axiosResponse = await this.postQuery(data as Record<string, unknown>);
      statusCode = axiosResponse.status;
      response = axiosResponse.data as Partial<RDO>;
      responseRaw = typeof axiosResponse.data === 'string' ? axiosResponse.data : JSON.stringify(axiosResponse.data);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        statusCode = error.response?.status || 0;
        responseRaw = JSON.stringify({
          error: error.message,
          code: error.code,
          status: statusCode,
        });
      } else {
        responseRaw = JSON.stringify({
          error: error instanceof Error ? error.message : 'Unknown error',
          status: statusCode,
        });
      }
    }

    const hrEnd = process.hrtime.bigint();
    const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

    return {
      requestRaw,
      responseRaw,
      response,
      responseTime,
      statusCode,
    };
  }
}
