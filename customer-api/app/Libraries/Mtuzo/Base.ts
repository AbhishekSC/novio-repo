import { validator } from '@ioc:Adonis/Core/Validator';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import Env from '@ioc:Adonis/Core/Env';
import Utils from 'App/Utils/Utils';

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = Partial<ARDI>;

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw: string;
  responseRaw: string;
  response?: Partial<RDO>;
  responseTime: number;
};

export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  ARDT extends Record<string, unknown>,
  RDT extends Record<string, unknown>,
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

  public abstract responseKeyMap(): Record<keyof RDO, keyof ARDO>;

  public abstract dataResponseKeyMap(): Record<keyof ARDT, keyof RDT>;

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

  public transposeResponse(data: Partial<RDO>): Partial<RDO> {
    return this.transpose(data, this.responseKeyMap()) as Partial<RDO>;
  }

  public processResponse(data: Partial<RDO>): Array<RDO | []> | Record<string, unknown> {
    if (Array.isArray(data)) {
      return data.map((item) => this.transpose(item, this.dataResponseKeyMap())) as Array<RDO | []>;
    } else {
      return this.transpose(data, this.dataResponseKeyMap()) as Record<string, unknown>;
    }
  }

  protected transpose(data: Record<string, unknown>, keyMap: Record<string, unknown>): Record<string, unknown> {
    return _.fromPairs(
      _.map(_.toPairs(data), ([key, value]) => {
        if (_.isObject(value) && !_.isArray(value) && keyMap[key]) {
          return [keyMap[key], this.transpose(value as Record<string, unknown>, keyMap)];
        } else {
          return [keyMap[key] || key, value];
        }
      }),
    );
  }

  public get apiKey(): string {
    return Env.get('MTUZO_API_KEY');
  }

  public get clientPass(): string {
    return Env.get('MTUZO_CLIENT_PASSWORD');
  }

  public get clientkey(): string {
    return Env.get('MTUZO_CLIENT_PASS_KEY');
  }

  public get apiEndpointUrl(): string {
    return Utils.isProduction()
      ? 'https://mtuzo.net/api/v5/offers/findcredilio'
      : 'https://mtuzo.net/api/v5/offers/findcredilio';
  }

  public async getQuery(request: Record<string, unknown>): Promise<AxiosResponse> {
    try {
      const headers = {
        clientkey: this.clientkey,
        clientpass: this.clientPass,
        apikey: this.apiKey,
      };

      const options = {
        headers,
        params: request,
        timeout: 15 * 1000,
      };
      return axios.get(this.apiEndpointUrl, options);
    } catch (error) {
      return error.response || { data: error.message };
    }
  }

  public processQueryParamBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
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
    const startTime = process.hrtime.bigint();
    const response = await this.getQuery(requestTransposed);
    const endTime = process.hrtime.bigint();
    let responseRaw = '';
    let responseTransposed: Record<string, unknown> = {};

    if (response?.data) {
      responseRaw = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      if (typeof response.data !== 'string') {
        responseTransposed = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseTransposed as Partial<RDO>);
      }
    }
    if (responseTransposed && responseTransposed.response) {
      responseTransposed.response = this.processResponse(responseTransposed.response);
    }

    return {
      requestRaw: JSON.stringify(requestTransposed),
      responseRaw,
      response: responseTransposed as RDO,
      responseTime: Utils.ms(startTime, endTime),
    };
  }
}
