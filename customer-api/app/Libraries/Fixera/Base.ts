import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import Application from '@ioc:Adonis/Core/Application';
import Env from '@ioc:Adonis/Core/Env';
import { validator } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw: string;
  responseRaw: string;
  response?: Partial<RDO>;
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

  public get partnerKey(): string {
    return Env.get('FIXERA_PARTNER_KEY');
  }

  public get partnerCode(): string {
    return Env.get('FIXERA_PARTNER_CODE');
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

  public get apiBaseUrl(): string {
    return Utils.isProduction() ? 'https://users-api.fixerra.in/user' : 'https://users-api.dev.fixerra.in/user';
  }

  public get isEncryptionRequired(): boolean {
    return false;
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('/');
  }

  private get certificatesFolderPath(): string {
    return path.join(Application.appRoot, 'certificates/fixera');
  }

  public async encryptedData(data: Partial<ARDI>): Promise<string> {
    const privateKey = await fs.promises.readFile(
      [this.certificatesFolderPath, 'novio-fixera-private.pem'].join('/'),
      'utf8',
    );
    const decryptedKey = crypto.createPrivateKey({
      key: privateKey,
      format: 'pem',
      passphrase: Env.get('FIXERA_PRIVATE_KEY_PASSWORD'),
    });
    const buffer = Buffer.from(data.mobile as string);
    const encrypted = crypto.privateEncrypt(decryptedKey, buffer);
    return encodeURIComponent(encrypted.toString('base64'));
  }

  public async processRequestBeforeQuery(data: Partial<ARDI>): Promise<Record<string, unknown>> {
    if (this.isEncryptionRequired) {
      return {
        data: await this.encryptedData(data),
      };
    }
    return data;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  public processResponseAfterTranspose(data: Partial<RDO>): Partial<RDO> {
    return data;
  }

  public async postQuery(data: string): Promise<AxiosResponse> {
    try {
      const headers: Record<string, string> = {
        'x-partner-code': this.partnerCode,
        'x-partner-key': this.partnerKey,
      };

      return axios.post(this.apiEndpointUrl, data, { headers });
    } catch (error) {
      return error.response;
    }
  }

  public preparePlainTextData(data: Record<string, unknown>): string {
    return _.chain(data)
      .toPairs()
      .map(([key, value]) => `${key}=${value}`)
      .join('&')
      .value();
  }

  public async call(data: Partial<RDI>): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    data = await this.validate(data);
    const requestTransposed = this.transposeRequest(data);
    const requestData = await this.processRequestBeforeQuery(requestTransposed);
    const requestRaw = this.preparePlainTextData(requestData);
    const response = await this.postQuery(requestRaw);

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
    };
  }
}
