import axios, { type AxiosResponse } from 'axios';
import cleverTapConfig from '#config/clevertap';
import { type CleverTapConfig } from '#libraries/clevertap/contracts/types/index';
import CommonHelper from '#helpers/common';
import _ from 'lodash';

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
  protected defaultResponseData: Partial<RDO> = {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(protected validatorClass?: any) {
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
      return this.validatorClass.validate(data) as Promise<Partial<RDI>>;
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
      data[key as keyof RDI] = data?.[key] ?? value;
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
    return 'https://in1.api.clevertap.com';
  }

  public get apiKey(): CleverTapConfig {
    return cleverTapConfig;
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('/');
  }

  public async query(data: Record<string, unknown> | []): Promise<AxiosResponse> {
    try {
      const options = {
        headers: {
          'X-CleverTap-Account-Id': this.apiKey.accountId,
          'X-CleverTap-Passcode': this.apiKey.passCode,
          'Content-Type': 'application/json',
        },
      };
      return await axios.post(this.apiEndpointUrl, data, options);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response) {
        return error.response;
      }
      return error as AxiosResponse;
    }
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
    return data;
  }

  public processResponseBeforeTranspose(data: Partial<ARDO>): Partial<ARDO> {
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
    const hrStart = process.hrtime.bigint();
    const response = await this.query(requestData);
    const hrEnd = process.hrtime.bigint();

    let responseRaw = '';
    let responseTransposed = this.defaultResponseData;
    if (response?.data) {
      responseRaw = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      if (typeof response.data === 'string') {
        responseTransposed = this.defaultResponseData;
      } else {
        const responseBeforeTranspose = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseBeforeTranspose);
        responseTransposed = this.processResponseAfterTranspose(responseTransposed);
      }
    }
    return {
      requestRaw: JSON.stringify(requestData),
      responseRaw,
      response: responseTransposed,
      responseTime: CommonHelper.ms(hrStart, hrEnd),
    };
  }
}
