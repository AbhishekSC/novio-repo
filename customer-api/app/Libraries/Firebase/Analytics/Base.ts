import { validator } from '@ioc:Adonis/Core/Validator';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import Env from '@ioc:Adonis/Core/Env';
import Utils from 'App/Utils/Utils';
import { AppPlatform } from 'Contracts/enums/Core';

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
  private defaultResponseData = {};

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
    return 'https://www.google-analytics.com/mp/collect';
  }

  public requestUrl(platform: AppPlatform): string {
    const firebaseAppId = platform === AppPlatform.ANDROID ? this.firebaseAndroidAppId : this.firebaseIosAppId;
    const apiSecret = platform === AppPlatform.ANDROID ? this.apiAndroidSecret : this.apiIosSecret;
    const url = `${this.apiBaseUrl}?firebase_app_id=${firebaseAppId}&api_secret=${apiSecret}`;
    return url;
  }

  public async query(data: Record<string, unknown>, platform: AppPlatform): Promise<AxiosResponse> {
    try {
      const url = this.requestUrl(platform);
      return await axios.post(url, data, {
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (error) {
      return error.response;
    }
  }

  public get firebaseAndroidAppId(): string {
    return Env.get('FIREBASE_ANALYTICS_ANDROID_APP_ID');
  }

  public get firebaseIosAppId(): string {
    return Env.get('FIREBASE_ANALYTICS_IOS_APP_ID');
  }

  public get apiAndroidSecret(): string {
    return Env.get('FIREBASE_ANALYTICS_ANDROID_API_SECRET');
  }

  public get apiIosSecret(): string {
    return Env.get('FIREBASE_ANALYTICS_IOS_API_SECRET');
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

  public async call(data: Partial<RDI>, platform: AppPlatform): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    data = await this.validate(data);
    const requestTransposed = this.transposeRequest(data);
    const startTime = process.hrtime.bigint();
    const response = await this.query(requestTransposed, platform);
    const endTime = process.hrtime.bigint();
    let responseRaw = '';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let responseTransposed: any = this.defaultResponseData;

    if (response?.status === 204 || response?.status === 200) {
      responseTransposed = { success: true };
      responseRaw = response?.data ? JSON.stringify(response.data) : '';
    } else if (response?.data) {
      responseRaw = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      responseTransposed = this.processResponseBeforeTranspose(response.data);
      responseTransposed = this.transposeResponse(responseTransposed);
      responseTransposed = this.processResponseAfterTranspose(responseTransposed);
    }
    return {
      requestRaw: JSON.stringify(requestTransposed),
      responseRaw,
      response: responseTransposed,
      responseTime: Utils.ms(startTime, endTime),
    };
  }
}
