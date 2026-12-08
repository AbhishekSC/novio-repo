import { validator } from '@ioc:Adonis/Core/Validator';
import _ from 'lodash';
import axios, { AxiosHeaders, AxiosResponse } from 'axios';
import Utils from 'App/Utils/Utils';
import xml2js from 'xml2js';
import FormData from 'form-data';
import { HttpMethodEnum } from 'Contracts/enums/Core';

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw: string;
  responseRaw: string;
  response: Partial<RDO>;
  responseTime: number;
};

export enum ResponseTypeEnum {
  XML = 'XML',
  JSON = 'JSON',
}

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = Partial<ARDI>;

export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
> {
  public abstract get httpMethod(): HttpMethodEnum;

  public abstract get apiEndpointUrl(): string;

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

  public transposeResponse(data: Partial<ARDO> | Record<string, unknown>): Partial<RDO> {
    return this.transpose(data as Record<string, unknown>, this.responseKeyMap()) as Partial<RDO>;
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

  public get apiHeaders(): AxiosHeaders {
    return {
      'Content-Type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
    } as unknown as AxiosHeaders;
  }

  public async query(data: Record<string, unknown>, form?: FormData): Promise<AxiosResponse> {
    try {
      const requestData = this.httpMethod === HttpMethodEnum.GET ? { params: data } : { data: form ?? data };

      return axios.request({
        url: this.apiEndpointUrl,
        method: this.httpMethod,
        headers: {
          ...(this.apiHeaders || {}),
        },
        ...requestData,
      });
    } catch (error) {
      return error.response;
    }
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
    return data;
  }

  public processResponseBeforeTranspose(data: unknown): Record<string, unknown> {
    if (typeof data === 'string') {
      try {
        return JSON.parse(data) as Record<string, unknown>;
      } catch {
        return {};
      }
    }

    if (_.isObject(data) && !_.isArray(data)) {
      return data as Record<string, unknown>;
    }

    return {};
  }

  public processResponseAfterTranspose(data: Partial<RDO>): Partial<RDO> {
    return data;
  }

  public abstract getResponseFormatType(): ResponseTypeEnum;

  public async getXmlToJson(data: string): Promise<Partial<ARDO>> {
    const json = await xml2js.parseStringPromise(data, {
      emptyTag: undefined,
      ignoreAttrs: true,
      explicitArray: false,
      trim: true,
    });

    return json as Partial<ARDO>;
  }

  public async call(data: Partial<RDI>, form?: FormData): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    data = await this.validate(data);
    const requestTransposed = this.transposeRequest(data);
    const requestData = this.processRequestBeforeQuery(requestTransposed);

    const startTime = process.hrtime.bigint();
    const response = await this.query(requestData, form);
    const endTime = process.hrtime.bigint();

    let responseRaw = '';
    let responseTransposed: Partial<RDO> = {};
    if (response?.data) {
      responseRaw = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);

      if (this.getResponseFormatType() === ResponseTypeEnum.XML) {
        const jsonResponse = await this.getXmlToJson(response.data);
        responseTransposed = this.transposeResponse(jsonResponse);
      } else if (typeof response.data === 'string' && !response.data.trim()) {
        responseTransposed = {};
      } else {
        const parsedData = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(parsedData);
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
