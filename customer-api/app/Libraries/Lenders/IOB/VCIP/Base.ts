import Application from '@ioc:Adonis/Core/Application';
import Env from '@ioc:Adonis/Core/Env';
import { validator } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import path from 'path';
import { EncDecUtility } from './Encryption/EncDecUtility';

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = Partial<ARDI>;

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw?: string;
  requestEncrypted?: string;
  responseRaw?: string;
  responseEncrypted?: string;
  response?: Partial<RDO>;
  responseTime?: number;
};

export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

  public abstract requestKeyMap(): Record<string, string>;

  public abstract responseKeyMap(): Record<string, string>;

  private transpose(data: Record<string, unknown>, keyMap: Record<string, unknown>): Record<string, unknown> {
    return _.mapKeys(data, (_value, key) => _.get(keyMap, key, key));
  }

  public transposeRequest(data: Partial<RDI>): Partial<ARDI> {
    return this.transpose(data, this.requestKeyMap()) as Partial<ARDI>;
  }

  public transposeResponse(data: Partial<ARDO>): Partial<RDO> {
    return this.transpose(data, this.responseKeyMap()) as Partial<RDO>;
  }

  public get defaultRequestData(): ApiRequestDataDefault<RDI> {
    return {};
  }

  public updateDefaultData(data: Partial<RDI>): Partial<RDI> {
    for (const [key, value] of Object.entries(this.defaultRequestData)) {
      data[key as keyof RDI] = data[key] ? data[key] : value;
    }
    return data;
  }

  public get apiBaseUrl(): string {
    // prod url to update
    return Utils.isProduction()
      ? 'https://apigateway.iob.in/iob-prod-ext/external/VCIP'
      : 'https://apigatewaysandbox.iob.in/iob-sb-ext/external/VCIP';
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return `${this.apiBaseUrl}/${this.serviceEndpoint}`;
  }

  public get timeout(): number {
    return 60 * 1000;
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
    return data;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  public get certificatesFolderPath(): string {
    return path.join(Application.appRoot, 'certificates');
  }

  public get credilioPrivateKeyPath(): string {
    return path.join(this.certificatesFolderPath, 'novio.key');
  }

  public get iobPublicKeyPath(): string {
    return path.join(this.certificatesFolderPath, 'iob-vcip-public.crt');
  }

  public encryptRequest(data: Record<string, unknown>): Record<string, unknown> {
    return EncDecUtility.getEncryptedData(JSON.stringify(data), this.credilioPrivateKeyPath, this.iobPublicKeyPath);
  }

  public decryptResponse(encData: string, encKey: string): Record<string, unknown> {
    const privateKeyPath = this.credilioPrivateKeyPath;
    const partnerCertPath = this.iobPublicKeyPath;
    return EncDecUtility.getDecryptedData({ encData, encKey }, privateKeyPath, partnerCertPath);
  }

  private get iobClientId(): string {
    return Env.get('IOB_CLIENT_ID', '');
  }

  private get iobVCIPClientId(): string {
    return Env.get('IOB_VCIP_CLIENT_ID', '');
  }

  private get iobVCIPClientSecret(): string {
    return Env.get('IOB_VCIP_CLIENT_SECRET', '');
  }

  public async postQuery(data: Record<string, unknown>): Promise<AxiosResponse> {
    try {
      return await axios.post(this.apiEndpointUrl, data, {
        timeout: this.timeout,
        headers: { 'IOB-Client-ID': this.iobClientId },
      });
    } catch (error) {
      return error.response;
    }
  }

  public async call(data: Partial<RDI>): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    data = await this.validate(data);

    const request = this.transposeRequest(data);
    const processedRequest = this.processRequestBeforeQuery(request);

    const encryptedRequest = EncDecUtility.getEncryptedData(
      JSON.stringify(processedRequest),
      this.credilioPrivateKeyPath,
      this.iobPublicKeyPath,
    );

    const startTime = process.hrtime.bigint();

    const response = await this.postQuery({
      ...encryptedRequest,
      clientId: this.iobVCIPClientId,
      secretKey: this.iobVCIPClientSecret,
      requestId: Utils.uniqueString(30),
      resTimestamp: Date.now().toString(),
    });

    const endTime = process.hrtime.bigint();

    let decryptedResponse: Record<string, unknown> = {};

    if (response?.data?.encData && response?.data?.encKey) {
      decryptedResponse = this.decryptResponse(response.data.encData, response.data.encKey);
    }

    const processedResponse = this.processResponseBeforeTranspose(decryptedResponse);
    const finalResponse = this.transposeResponse(processedResponse as Partial<ARDO>);

    return {
      requestRaw: JSON.stringify(processedRequest),
      requestEncrypted: JSON.stringify(encryptedRequest),
      responseRaw: JSON.stringify(decryptedResponse),
      responseEncrypted: JSON.stringify(response?.data ?? {}),
      response: finalResponse as Partial<RDO>,
      responseTime: Utils.ms(startTime, endTime),
    };
  }
}
