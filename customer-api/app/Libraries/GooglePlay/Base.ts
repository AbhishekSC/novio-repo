import Env from '@ioc:Adonis/Core/Env';
import { validator } from '@ioc:Adonis/Core/Validator';
import axios, { AxiosHeaders, AxiosResponse } from 'axios';
import { GoogleAuth } from 'google-auth-library';
import _ from 'lodash';
import path from 'path';
import Application from '@ioc:Adonis/Core/Application';
import fs from 'fs';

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
    return 'https://playintegrity.googleapis.com/v1';
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('/');
  }

  private get scopeUrl(): string {
    return 'https://www.googleapis.com/auth/playintegrity';
  }

  private async getApiHeaders(): Promise<AxiosHeaders> {
    const credentials = JSON.parse(fs.readFileSync(this.certificateFilePath, 'utf-8'));
    const auth = new GoogleAuth({
      scopes: this.scopeUrl,
      credentials,
    });

    const client = await auth.getClient();
    const accessToken = (await client.getAccessToken()).token;

    return {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    } as unknown as AxiosHeaders;
  }

  public async postQuery(data: Record<string, unknown>): Promise<AxiosResponse> {
    const headers = await this.getApiHeaders();
    try {
      return axios.post(this.apiEndpointUrl, data, { headers });
    } catch (error) {
      return error.response || { data: error.message };
    }
  }

  public async call(data: Partial<RDI>): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    data = await this.validate(data);
    const requestTransposed = this.transposeRequest(data);
    const response = await this.postQuery(requestTransposed);

    let responseRaw = {};
    let responseTransposed = {};

    if (response?.data) {
      responseRaw = response.data;
      responseTransposed = this.transposeResponse(responseRaw);
    }

    return {
      requestRaw: JSON.stringify(requestTransposed),
      responseRaw: JSON.stringify(responseRaw),
      response: responseTransposed,
    };
  }

  public get packageName(): string {
    return Env.get('GOOGLE_PLAY_INTEGRITY_PACKAGE_NAME');
  }

  private get certificateFilePath(): string {
    return path.join(Application.appRoot, 'certificates/google-play', 'service-account-key.json');
  }
}
