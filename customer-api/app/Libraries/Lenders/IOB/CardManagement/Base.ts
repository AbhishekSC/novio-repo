import { validator } from '@ioc:Adonis/Core/Validator';
import Application from '@ioc:Adonis/Core/Application';
import Utils from 'App/Utils/Utils';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import path from 'path';
import IobCardManagementEncryptionService from './Encryption/index';
import { IobCardManagementTokenStepEnum } from '../contracts/enum';

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = Partial<ARDI>;

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw?: string;
  requestEncrypted?: string;
  responseRaw?: string;
  responseEncrypted?: string;
  response?: Partial<RDO>;
  transactionId?: string;
  responseTime?: number;
  aesKeyHex?: string; // Store AES key for session-based APIs
};

/**
 * Base class for IOB Card Management APIs
 *
 * Implements AES-GCM + RSA encryption scheme:
 * - Request: { key: "<RSA encrypted AES key>", data: "<AES encrypted payload>" }
 * - Response: { encData: "<AES encrypted response>" }
 *
 * Headers:
 * - accept: application/json
 * - Content-Type: application/json
 * - source: IOB
 */
export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
> {
  protected customerId: number | null = null;

  /**
   * Encryption service instance (persisted for request/response pair)
   */
  private encryptionService: IobCardManagementEncryptionService;

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types, @typescript-eslint/no-explicit-any
  constructor(private validatorClass?: any) {
    this.validatorClass = validatorClass;
    this.encryptionService = new IobCardManagementEncryptionService();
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

  /**
   * Base URL for IOB Card Management APIs
   */
  public get apiBaseUrl(): string {
    return Utils.isProduction() ? 'https://creditcard.iob.bank.in' : 'https://isgmv.co.in:9443';
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return `${this.apiBaseUrl}${this.serviceEndpoint}`;
  }

  public get certificatesFolderPath(): string {
    return path.join(Application.appRoot, 'certificates');
  }

  /**
   * Token step enum for logging
   * Must be overridden in subclass to specify the correct token step
   */
  public abstract get tokenStepEnum(): IobCardManagementTokenStepEnum;

  /**
   * Whether this API requires encryption
   * Card Management APIs use AES-GCM + RSA encryption
   */
  public get requiresEncryption(): boolean {
    return true;
  }

  public get timeout(): number {
    return 60 * 1000; // 60 seconds
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
    return data;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  /**
   * Get request headers for Card Management API
   *
   * Headers:
   * - accept: application/json
   * - Content-Type: application/json
   * - source: IOB
   */
  public getHeaders(): Record<string, string> {
    return {
      accept: 'application/json',
      'Content-Type': 'application/json',
      source: 'IOB_SDK',
    };
  }

  /**
   * Get encryption service instance
   */
  protected getEncryptionService(): IobCardManagementEncryptionService {
    return this.encryptionService;
  }

  /**
   * Set AES key for response decryption (for session-based APIs)
   *
   * @param hexKey - AES key as hex string
   */
  public setAesKeyForDecryption(hexKey: string): void {
    this.encryptionService.setAesKeyFromHex(hexKey);
  }

  public async postQuery(data: Record<string, unknown>): Promise<AxiosResponse> {
    const headers = this.getHeaders();

    try {
      return await axios.post(this.apiEndpointUrl, data, {
        headers,
        timeout: this.timeout,
      });
    } catch (error) {
      return error.response;
    }
  }

  /**
   * Encrypt request payload using AES-GCM + RSA
   *
   * @param data - Plain JSON request data
   * @returns Encrypted request object { key: string, data: string }
   */
  public async encryptRequest(data: Record<string, unknown>): Promise<{ key: string; data: string }> {
    return this.encryptionService.encryptRequest(data);
  }

  /**
   * Decrypt response payload from AES-GCM
   *
   * @param encryptedResponse - Encrypted response { encData: string } or string
   * @returns Decrypted JSON response
   */
  public decryptResponse(encryptedResponse: string | { encData: string }): Record<string, unknown> {
    return this.encryptionService.decryptResponse(encryptedResponse);
  }

  /**
   * Check if response is encrypted
   */
  private isEncryptedResponse(response: unknown): boolean {
    return this.encryptionService.isEncryptedResponse(response);
  }

  /**
   * Main API call method with encryption support
   *
   * Process:
   * 1. Validate and transform request data
   * 2. Encrypt request if required
   * 3. Send to IOB Card Management API
   * 4. Decrypt response if encrypted
   * 5. Transform and return response
   *
   * @param data - Request data
   * @param customerId - Customer ID for logging
   */
  public async call(data: Partial<RDI>): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    data = await this.validate(data);

    const transposeRequest = this.transposeRequest(data);
    const requestData = this.processRequestBeforeQuery(transposeRequest);

    let requestEncrypted = '';
    let responseEncrypted = '';
    let responseRaw = '';
    let responseTransposed = {};
    let aesKeyHex: string | undefined;

    let finalRequestData: Record<string, unknown>;
    if (this.requiresEncryption) {
      const encrypted = await this.encryptRequest(requestData);
      requestEncrypted = JSON.stringify(encrypted);
      finalRequestData = encrypted;
      // Store AES key for session-based APIs
      aesKeyHex = this.encryptionService.getCurrentAesKeyHex() || undefined;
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
          const decryptedData = this.decryptResponse(response.data);
          responseRaw = JSON.stringify(decryptedData);
          responseTransposed = this.processResponseBeforeTranspose(decryptedData);
          responseTransposed = this.transposeResponse(responseTransposed);
        } catch (error) {
          responseRaw = responseEncrypted;
          responseTransposed = { error: 'Failed to decrypt response', message: error.message };
        }
      } else {
        // Response might not be encrypted (e.g., error responses)
        responseRaw = JSON.stringify(response.data);
        responseTransposed = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseTransposed);
      }
    } else if (response) {
      responseRaw = JSON.stringify({ response });
    }

    return {
      requestRaw: JSON.stringify(requestData),
      requestEncrypted,
      responseRaw,
      responseEncrypted,
      response: responseTransposed ?? response,
      responseTime: Utils.ms(startTime, endTime),
      aesKeyHex,
    };
  }
}
