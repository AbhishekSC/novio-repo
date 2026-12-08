import Env from '@ioc:Adonis/Core/Env';
import { validator } from '@ioc:Adonis/Core/Validator';
import Application from '@ioc:Adonis/Core/Application';
import Utils from 'App/Utils/Utils';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import https from 'https';
import FileCache from 'App/Utils/FileCache';
import path from 'path';
import IobTokenService from './Token/index';
import IobEncryptionService from './Encryption/index';
import { IobTokenStepEnum } from 'App/Libraries/Lenders/IOB/contracts/enum/index';

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = Partial<ARDI>;

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw?: string;
  requestEncrypted?: string;
  responseRaw?: string;
  responseEncrypted?: string;
  response?: Partial<RDO>;
  transactionId?: string;
  responseTime?: number;
};

export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
> {
  protected customerId: number | null = null;

  protected iobCustomerDetailId: number | null = null;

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

  public transposeRequest(data: Partial<RDI>): Partial<ARDI> {
    return this.transpose(data, this.requestKeyMap()) as Partial<ARDI>;
  }

  public transposeResponse(data: Partial<ARDO>): Partial<RDO> {
    return this.transpose(data, this.responseKeyMap()) as Partial<RDO>;
  }

  protected transpose(data: Record<string, unknown>, keyMap: Record<string, unknown>): Record<string, unknown> {
    return _.mapKeys(data, (_value, key) => _.get(keyMap, key, key));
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
    return Utils.isProduction()
      ? 'https://apigateway.iob.in/iob-prod-ext/external'
      : 'https://apigatewaysandbox.iob.in/iob-sb-ext/external';
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return `${this.apiBaseUrl}${this.serviceEndpoint}`;
  }

  public get certificatesFolderPath(): string {
    return path.join(Application.appRoot, 'certificates');
  }

  public get clientId(): string {
    return Env.get('IOB_CLIENT_ID', '');
  }

  public get clientSecret(): string {
    return Env.get('IOB_CLIENT_SECRET', '');
  }

  public get apiKey(): string {
    return Env.get('IOB_API_KEY', '');
  }

  /**
   * Token scope for OAuth authentication
   * Override this in subclass for different API scopes
   */
  public get tokenScope(): string {
    return 'validate';
  }

  /**
   * Token endpoint path for OAuth (relative path)
   * Override this in subclass if API has different token endpoint
   */
  public get tokenEndpointPath(): string {
    return '/iob-sb-ext/external/panvalidation-oauth/oauth2/token';
  }

  /**
   * Token step enum for logging
   * Must be overridden in subclass to specify the correct token step
   */
  public abstract get tokenStepEnum(): IobTokenStepEnum;

  /**
   * Whether this API requires OAuth authentication
   */
  public get requiresOAuth(): boolean {
    return true;
  }

  /**
   * Whether this API requires JWE/JWS encryption
   * All external IOB APIs require encryption
   */
  public get requiresEncryption(): boolean {
    return true;
  }

  /**
   * Get token service instance with correct scope and endpoint
   */
  private getTokenService(): IobTokenService {
    const context =
      this.customerId && this.iobCustomerDetailId
        ? { customerId: this.customerId, tokenStep: this.tokenStepEnum, iobCustomerDetailId: this.iobCustomerDetailId }
        : undefined;
    const tokenService = new IobTokenService(this.tokenScope, context);
    tokenService.setTokenEndpoint(this.tokenEndpointPath);
    return tokenService;
  }

  /**
   * Get encryption service instance
   */
  private getEncryptionService(): IobEncryptionService {
    return new IobEncryptionService();
  }

  /**
   * Get OAuth access token
   */
  public async getAccessToken(): Promise<string> {
    const tokenService = this.getTokenService();
    return tokenService.getAccessToken();
  }

  public get timeout(): number {
    return 60 * 1000; // 60 seconds
  }

  public get useSSLCertificates(): boolean {
    return false;
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
    return data;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  public async getHttpsAgent(): Promise<https.Agent | undefined> {
    if (!this.useSSLCertificates) {
      return undefined;
    }

    return new https.Agent({
      key: await FileCache.read(path.join(this.certificatesFolderPath, 'iob.key')),
      cert: await FileCache.read(path.join(this.certificatesFolderPath, 'iob.crt')),
    });
  }

  /**
   * Get request headers including OAuth token if required
   */
  public async getHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Add OAuth Bearer token if required
    if (this.requiresOAuth) {
      const accessToken = await this.getAccessToken();
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    // Add API key if available (some APIs may use both)
    if (this.apiKey) {
      headers['X-API-Key'] = this.apiKey;
    }

    return headers;
  }

  public async postQuery(data: Record<string, unknown>): Promise<AxiosResponse> {
    const headers = await this.getHeaders();
    const httpsAgent = await this.getHttpsAgent();

    try {
      const config: Record<string, unknown> = {
        headers,
        timeout: this.timeout,
      };

      if (httpsAgent) {
        config.httpsAgent = httpsAgent;
      }

      return await axios.post(this.apiEndpointUrl, data, config);
    } catch (error) {
      return error.response;
    }
  }

  /**
   * Encrypt request payload using JWE + JWS
   *
   * @param data - Plain JSON request data
   * @returns Encrypted request object { enc: "..." }
   */
  public async encryptRequest(data: Record<string, unknown>): Promise<{ enc: string }> {
    const encryptionService = this.getEncryptionService();
    return encryptionService.formatEncryptedRequest(data);
  }

  /**
   * Decrypt response payload from JWS + JWE
   *
   * @param encryptedResponse - Encrypted response (string or { enc: "..." })
   * @returns Decrypted JSON response
   */
  public async decryptResponse(encryptedResponse: string | { enc: string }): Promise<Record<string, unknown>> {
    const encryptionService = this.getEncryptionService();
    return encryptionService.decryptResponse(encryptedResponse);
  }

  /**
   * Check if response is encrypted
   */
  private isEncryptedResponse(response: unknown): boolean {
    if (typeof response === 'string') {
      return response.startsWith('eyJ');
    }
    if (response && typeof response === 'object' && 'enc' in response) {
      return true;
    }
    return false;
  }

  /**
   * Main API call method with encryption support
   *
   * Process:
   * 1. Validate and transform request data
   * 2. Encrypt request if required
   * 3. Send to IOB API with OAuth token
   * 4. Decrypt response if encrypted
   * 5. Transform and return response
   *
   * @param data - Request data
   * @param customerId - Customer ID for token logging (required)
   */
  public async call(
    data: Partial<RDI>,
    { customerId, iobCustomerDetailId }: { customerId: number; iobCustomerDetailId: number },
  ): Promise<ApiResponseData<RDO>> {
    this.customerId = customerId;
    this.iobCustomerDetailId = iobCustomerDetailId;
    data = this.updateDefaultData(data);
    data = await this.validate(data);

    const transposeRequest = this.transposeRequest(data);
    const requestData = this.processRequestBeforeQuery(transposeRequest);

    let requestEncrypted = '';
    let responseEncrypted = '';
    let responseRaw = '';
    let responseTransposed = {};

    let finalRequestData: Record<string, unknown>;
    if (this.requiresEncryption) {
      const encrypted = await this.encryptRequest(requestData);
      requestEncrypted = encrypted.enc;
      finalRequestData = encrypted;
    } else {
      finalRequestData = requestData;
    }

    const startTime = process.hrtime.bigint();
    const response = await this.postQuery(finalRequestData);
    const endTime = process.hrtime.bigint();

    if (response?.data) {
      // Check if response is encrypted and decrypt if needed
      if (this.requiresEncryption && this.isEncryptedResponse(response.data)) {
        responseEncrypted = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);

        try {
          const decryptedData = await this.decryptResponse(response.data);
          responseRaw = JSON.stringify(decryptedData);
          responseTransposed = this.processResponseBeforeTranspose(decryptedData);
          responseTransposed = this.transposeResponse(responseTransposed);
        } catch (error) {
          responseRaw = responseEncrypted;
          responseTransposed = { error: 'Failed to decrypt response', message: error.message };
        }
      } else {
        responseRaw = JSON.stringify(response.data);
        responseTransposed = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseTransposed);
      }
    }

    return {
      requestRaw: JSON.stringify(requestData),
      requestEncrypted,
      responseRaw,
      responseEncrypted,
      response: responseTransposed,
      responseTime: Utils.ms(startTime, endTime),
    };
  }
}
