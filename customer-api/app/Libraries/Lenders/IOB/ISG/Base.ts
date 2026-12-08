import { validator } from '@ioc:Adonis/Core/Validator';
import Env from '@ioc:Adonis/Core/Env';
import Utils from 'App/Utils/Utils';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import EncryptionService from './Encryption';
import IobTokenService from './Token';
import { IobTokenStepEnum } from '../contracts/enum';
import { ISG_API_ENDPOINTS } from '../contracts/constant';

export type DeepPartial<T> = T extends Array<infer U>
  ? Array<DeepPartial<U>>
  : T extends object
  ? { [K in keyof T]?: DeepPartial<T[K]> }
  : T;

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = DeepPartial<ARDI>;

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw?: string;
  requestEncrypted?: string;
  responseRaw?: string;
  responseEncrypted?: string;
  response?: Partial<RDO>;
  responseTime?: number;
};

export type IsgHeader = {
  reqId: string;
};

export type IsgRequest<T> = {
  request: T;
  header: IsgHeader;
};

export type IsgResponseStatus = {
  result: 'S' | 'F';
  errCode?: string;
  msg?: Array<{ respCode: string; respDesc: string }> | string;
};

export type IsgResponse<T> = {
  response: T & IsgResponseStatus;
  header: IsgHeader;
};

export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
> {
  protected customerId: number | null = null;

  protected iobCustomerDetailId: number | null = null;

  private encryptionService: EncryptionService;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private validatorClass?: any) {
    this.validatorClass = validatorClass;
    this.encryptionService = new EncryptionService();
  }

  /**
   * Set customer ID for OAuth token logging
   */
  public setCustomerId(customerId: number, iobCustomerDetailId: number): void {
    this.customerId = customerId;
    this.iobCustomerDetailId = iobCustomerDetailId;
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
    return {} as DeepPartial<RDI>;
  }

  public updateDefaultData(data: Partial<RDI>): Partial<RDI> {
    return _.merge({}, this.defaultRequestData, data);
  }

  public get apiBaseUrl(): string {
    return Utils.isProduction()
      ? 'https://apigateway.iob.in/iob-prod-ext/external'
      : 'https://apigatewaysandbox.iob.in/iob-sb-ext/external';
  }

  public abstract get serviceEndpoint(): string;

  public abstract get apiRequestName(): string;

  public abstract get apiResponseName(): string;

  public get apiEndpointUrl(): string {
    return `${this.apiBaseUrl}${ISG_API_ENDPOINTS.CREDIT_CARD_SERVICES}`;
  }

  public get timeout(): number {
    return 60 * 1000;
  }

  protected get userId(): string {
    return Env.get('IOB_ISG_USER_ID', '');
  }

  protected get password(): string {
    return Env.get('IOB_ISG_PASSWORD', '');
  }

  /**
   * Token scope for OAuth authentication
   */
  public abstract get tokenScope(): string;

  /**
   * Token endpoint path for OAuth (relative path)
   */
  public abstract get tokenEndpointPath(): string;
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
   * Get token service instance with correct scope and endpoint
   */
  private getTokenService(): IobTokenService {
    const context =
      this.customerId && this.iobCustomerDetailId
        ? { customerId: this.customerId, iobCustomerDetailId: this.iobCustomerDetailId, tokenStep: this.tokenStepEnum }
        : undefined;
    const tokenService = new IobTokenService(this.tokenScope, context);
    tokenService.setTokenEndpoint(this.tokenEndpointPath);
    return tokenService;
  }

  /**
   * Get OAuth access token
   */
  public async getAccessToken(): Promise<string> {
    const tokenService = this.getTokenService();
    return tokenService.getAccessToken();
  }

  /**
   * Get request headers including OAuth token
   */
  public async getHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      'Content-Type': 'text/plain',
    };

    // Add OAuth Bearer token
    if (this.requiresOAuth) {
      const accessToken = await this.getAccessToken();
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    return headers;
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
    return data;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  public buildRequestPayload(data: Partial<ARDI>, reqId: string): Record<string, unknown> {
    const processedRequest = this.processRequestBeforeQuery(data);
    return {
      [this.apiRequestName]: {
        request: processedRequest,
        header: {
          reqId,
        },
      },
    };
  }

  public async postQuery(encryptedData: string): Promise<AxiosResponse> {
    try {
      const headers = await this.getHeaders();
      return await axios.post(this.apiEndpointUrl, encryptedData, {
        headers,
        timeout: this.timeout,
      });
    } catch (error) {
      return error.response;
    }
  }

  public async call(
    data: Partial<RDI>,
    { customerId, iobCustomerDetailId }: { customerId: number; iobCustomerDetailId: number },
  ): Promise<ApiResponseData<RDO>> {
    // Set customer ID for token logging
    this.setCustomerId(customerId, iobCustomerDetailId);
    data = this.updateDefaultData(data);
    data = await this.validate(data);

    const request = this.transposeRequest(data);
    const requestPayload = this.buildRequestPayload(request, this.serviceEndpoint);
    const jsonPayload = JSON.stringify(requestPayload);

    // Encrypt the request payload
    const encryptedRequest = this.encryptionService.encrypt(jsonPayload);

    const startTime = process.hrtime.bigint();
    const response = await this.postQuery(encryptedRequest);
    const endTime = process.hrtime.bigint();

    let decryptedResponse: Record<string, unknown> = {};
    let responseEncrypted = '';

    if (response?.data) {
      try {
        // Response should be encrypted string
        responseEncrypted = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);

        // Decrypt the response
        const decrypted = this.encryptionService.decrypt(responseEncrypted);
        decryptedResponse = JSON.parse(decrypted);
      } catch (error) {
        return {
          requestRaw: jsonPayload,
          requestEncrypted: encryptedRequest,
          responseRaw: responseEncrypted,
          responseTime: Utils.ms(startTime, endTime),
        };
      }
    }

    // Extract the actual response from the ISG wrapper
    const isgResponse = decryptedResponse[this.apiResponseName] as IsgResponse<ARDO>;
    if (isgResponse?.response) {
      const processedResponse = this.processResponseBeforeTranspose(isgResponse.response);
      const finalResponse = this.transposeResponse(processedResponse as Partial<ARDO>);

      return {
        requestRaw: jsonPayload,
        requestEncrypted: encryptedRequest,
        responseRaw: JSON.stringify(decryptedResponse),
        responseEncrypted: responseEncrypted,
        response: finalResponse as Partial<RDO>,
        responseTime: Utils.ms(startTime, endTime),
      };
    }

    return {
      requestRaw: jsonPayload,
      requestEncrypted: encryptedRequest,
      responseRaw: JSON.stringify(decryptedResponse),
      responseEncrypted: responseEncrypted,
      responseTime: Utils.ms(startTime, endTime),
    };
  }
}
