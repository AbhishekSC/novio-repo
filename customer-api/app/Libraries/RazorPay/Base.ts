import { validator } from '@ioc:Adonis/Core/Validator';
import _ from 'lodash';
import axios, { AxiosHeaders, AxiosResponse } from 'axios';
import razorpayConfig from '../../../config/razorpay';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Utils from 'App/Utils/Utils';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw: string;
  responseRaw: string;
  response: Partial<RDO>;
  responseTime: number;
  isError: boolean;
};

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = Partial<ARDI>;

export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
> {
  constructor(
    protected source: RazorpayMidSourceEnum,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private validatorClass?: any,
  ) {
    this.validatorClass = validatorClass;
  }

  public abstract get httpMethod(): HttpMethodEnum;

  public abstract get apiEndpoint(): string;

  public get apiEndpointUrl(): string {
    return `${this.apiBaseUrl}${this.apiEndpoint}`;
  }

  public get apiBaseUrl(): string {
    return Utils.isProduction() ? 'https://api.razorpay.com' : 'https://api.razorpay.com';
  }

  public get apiCredentials(): { keyId: string; keySecret: string } {
    const config = razorpayConfig[this.source];
    return {
      keyId: config.keyId,
      keySecret: config.keySecret,
    };
  }

  public get authorizationHeader(): string {
    const { keyId, keySecret } = this.apiCredentials;
    const credentials = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    return `Basic ${credentials}`;
  }

  public get apiHeaders(): AxiosHeaders {
    return {
      'Content-Type': 'application/json',
      Authorization: this.authorizationHeader,
    } as unknown as AxiosHeaders;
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

  public async query(data: Record<string, unknown>): Promise<AxiosResponse> {
    try {
      const requestData = this.httpMethod === HttpMethodEnum.GET ? { params: data } : { data };

      return axios.request({
        url: this.apiEndpointUrl,
        method: this.httpMethod,
        headers: {
          ...(this.apiHeaders || {}),
        },
        validateStatus: () => true, // Accept all HTTP status codes as valid responses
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
    data = this.updateDefaultData(data);
    data = await this.validate(data);
    const requestTransposed = this.transposeRequest(data);
    const requestData = this.processRequestBeforeQuery(requestTransposed);

    const startTime = process.hrtime.bigint();
    const response = await this.query(requestData);
    const endTime = process.hrtime.bigint();

    let responseRaw = '';
    let responseTransposed = {};
    let isError = false;

    if (response && response.data) {
      responseRaw = JSON.stringify(response.data);

      // Check if this is an error response (Razorpay error responses have 'error' property)
      if (response.data.error && typeof response.data.error === 'object') {
        isError = true;
        // Still process the response normally so error fields are available
        const responseProcessed = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseProcessed as Partial<ARDO>);
        responseTransposed = this.processResponseAfterTranspose(responseTransposed);
      } else if (response.status && response.status >= 400) {
        // HTTP error status without proper error structure
        isError = true;
        const responseProcessed = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseProcessed as Partial<ARDO>);
        responseTransposed = this.processResponseAfterTranspose(responseTransposed);
      } else {
        // Success response
        const responseProcessed = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseProcessed as Partial<ARDO>);
        responseTransposed = this.processResponseAfterTranspose(responseTransposed);
      }
    }

    return {
      requestRaw: JSON.stringify(requestData),
      responseRaw,
      response: responseTransposed,
      responseTime: Utils.ms(startTime, endTime),
      isError,
    };
  }
}
