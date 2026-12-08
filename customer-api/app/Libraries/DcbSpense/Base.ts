import Config from '@ioc:Adonis/Core/Config';
import { validator } from '@ioc:Adonis/Core/Validator';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import jwt from 'jsonwebtoken';
import { DcbSpenseConfig } from './contract/types';
import DcbEncryptionDecryption, { RequestEncryptResponseType } from './Utils/DcbEncryptionDecryption';

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestEncrypted: Record<string, unknown>;
  responseEncrypted: Record<string, unknown>;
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

  public get apiKey(): DcbSpenseConfig {
    return Config.get('dcbSpense');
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

  public get timeout(): number {
    return 50000;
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

  public get apiBaseUrl(): string {
    return Utils.isProduction() ? 'https://cbp-api.dcb.bank.in' : 'https://uat2cbp.dcbbank.com';
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('/');
  }

  public async postQuery(data: RequestEncryptResponseType, authToken?: string): Promise<AxiosResponse> {
    const { encrypted } = data;
    try {
      const headers: Record<string, string> = {};
      headers.kid = this.apiKey.dcbKeyId;
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const options = {
        timeout: this.timeout,
        headers,
      };
      return await axios.post(this.apiEndpointUrl, { encrypted }, options);
    } catch (error: unknown) {
      return (error as { response: AxiosResponse }).response;
    }
  }

  public jwtToken(data: { phone: string; email?: string }): string {
    const payload = {
      ...data,
      iat: Math.floor(DateTime.now().plus({ minutes: 2 }).toSeconds()),
    };
    const secretKey = this.apiKey.dcbS2sSecret;
    const signOptions: jwt.SignOptions = { algorithm: 'HS256', header: { kid: this.apiKey.dcbKeyId, alg: 'HS256' } };

    return jwt.sign(payload, secretKey, signOptions);
  }

  public async processRequestBeforeQuery(data: Partial<ARDI>): Promise<RequestEncryptResponseType> {
    return DcbEncryptionDecryption.requestEncrypt(data);
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  public processResponseAfterTranspose(data: Partial<RDO>): Partial<RDO> {
    return data;
  }

  public async decryptResponse(response: string): Promise<Record<string, unknown>> {
    try {
      const decrypted = await DcbEncryptionDecryption.decryptS2SResponse(response);
      return JSON.parse(decrypted);
    } catch (error) {
      return {};
    }
  }

  public async call(data: Partial<RDI>, customerId: number, authToken?: string): Promise<ApiResponseData<RDO>> {
    void customerId;
    data = this.updateDefaultData(data);
    data = await this.validate(data);
    const requestTransposed = this.transposeRequest(data);
    const requestData = await this.processRequestBeforeQuery(requestTransposed);
    const startTime = process.hrtime.bigint();
    const response = await this.postQuery(requestData, authToken);
    const endTime = process.hrtime.bigint();
    let responseTransposed = {};
    let decryptedResponse = {};
    if (response?.data) {
      if (typeof response.data === 'string') {
        responseTransposed = {};
      } else {
        decryptedResponse = await this.decryptResponse(response.data?.encrypted);
        responseTransposed = this.processResponseBeforeTranspose(decryptedResponse);
        responseTransposed = this.transposeResponse(responseTransposed);
        responseTransposed = this.processResponseAfterTranspose(responseTransposed);
      }
    }

    return {
      requestRaw: JSON.stringify(requestTransposed),
      responseRaw: JSON.stringify(decryptedResponse),
      requestEncrypted: requestData?.encrypted ? { encrypted: requestData?.encrypted } : {},
      responseEncrypted: _.isObject(response?.data as Record<string, unknown>)
        ? response.data
        : _.isString(response?.data as string)
        ? { message: response?.data }
        : {},
      response: responseTransposed,
      responseTime: Utils.ms(startTime, endTime),
    };
  }
}
