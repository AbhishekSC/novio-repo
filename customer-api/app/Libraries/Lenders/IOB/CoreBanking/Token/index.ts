import Env from '@ioc:Adonis/Core/Env';
import axios from 'axios';
import Utils from 'App/Utils/Utils';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import MonitoringService from 'App/Services/MonitoringService';
import { IobTokenStepEnum } from '../../contracts/enum';
import { IobTokenStepToMonitoringCodeMap } from '../../contracts/constant';

// Token Response Type
export type IobTokenResponseType = {
  token_type: string;
  access_token: string;
  scope: string;
  expires_in: number;
  consented_on: number;
};

// Token context for logging
export type IobTokenContextType = {
  customerId: number;
  iobCustomerDetailId: number;
  tokenStep: IobTokenStepEnum;
};

export default class IobTokenService {
  private scope: string;

  private customTokenEndpoint: string | null = null;

  private context: IobTokenContextType | null = null;

  constructor(scope = 'validate', context?: IobTokenContextType) {
    this.scope = scope;
    this.context = context || null;
  }

  /**
   * Set context for logging (customerId and tokenStep)
   */
  public setContext(context: IobTokenContextType): void {
    this.context = context;
  }

  /**
   * Get the token base URL based on environment
   */
  public get tokenBaseUrl(): string {
    return Utils.isProduction()
      ? 'https://apigateway.iob.in/iob-prod-ext/external'
      : 'https://apigatewaysandbox.iob.in/iob-sb-ext/external';
  }

  /**
   * Get the token endpoint URL
   * Uses custom endpoint if set, otherwise falls back to environment variable
   */
  public get tokenEndpoint(): string {
    if (this.customTokenEndpoint) {
      return this.customTokenEndpoint;
    }
    return '/panvalidation-oauth/oauth2/token';
  }

  /**
   * Set custom token endpoint for this service instance
   */
  public setTokenEndpoint(endpoint: string): void {
    this.customTokenEndpoint = endpoint;
  }

  /**
   * Get full token URL
   */
  public get tokenUrl(): string {
    return `${this.tokenBaseUrl}${this.tokenEndpoint}`;
  }

  /**
   * Get client ID from environment
   */
  public get clientId(): string {
    return Env.get('IOB_CLIENT_ID', '');
  }

  /**
   * Get client secret from environment
   */
  public get clientSecret(): string {
    return Env.get('IOB_CLIENT_SECRET', '');
  }

  /**
   * Get the scope for this token request
   */
  public getScope(): string {
    return this.scope;
  }

  /**
   * Set the scope for this token request
   */
  public setScope(scope: string): void {
    this.scope = scope;
  }

  /**
   * Log the token request/response
   */
  private async logRequestResponse({
    responseData,
    errorDetails,
    startTime,
    endTime,
  }: {
    responseData: Record<string, unknown> | null;
    errorDetails?: string;
    startTime: bigint;
    endTime: bigint;
  }): Promise<void> {
    if (!this.context) {
      return;
    }

    await IobRequestResponseLog.validateCreate({
      customerId: this.context.customerId,
      iobCustomerDetailId: this.context.iobCustomerDetailId,
      step: this.context.tokenStep,
      request: {},
      response: responseData as Record<string, unknown>,
      responseRaw: JSON.stringify(responseData),
      errorDetails: errorDetails || undefined,
      responseTime: Utils.ms(startTime, endTime),
    });
  }

  /**
   * Fetch a new token from IOB OAuth server
   */
  public async fetchToken(): Promise<IobTokenResponseType> {
    const params = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      scope: this.scope,
      grant_type: 'client_credentials',
    });

    const startTime = process.hrtime.bigint();
    let isSuccessResponse = false;
    let responseTime: number | undefined;

    try {
      const response = await axios.post(this.tokenUrl, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 30000, // 30 seconds timeout
      });

      const endTime = process.hrtime.bigint();
      const tokenResponse = response.data as IobTokenResponseType;
      isSuccessResponse = !!tokenResponse.access_token;
      responseTime = Utils.ms(startTime, endTime);
      await this.logRequestResponse({ responseData: tokenResponse, startTime, endTime });

      if (this.context) {
        MonitoringService.logMetric({
          code: IobTokenStepToMonitoringCodeMap[this.context.tokenStep],
          status: isSuccessResponse ? 'success' : 'error',
          responseTime,
          response: tokenResponse,
        });
      }

      if (!isSuccessResponse) {
        throw new Error('Token response does not contain access_token');
      }

      return tokenResponse;
    } catch (error) {
      const endTime = process.hrtime.bigint();
      const errorMessage = error.response?.data?.error_description || error.message || 'Token fetch failed';
      const errorResponse = error.response?.data || { error: errorMessage };
      responseTime = Utils.ms(startTime, endTime);
      await this.logRequestResponse({ responseData: errorResponse, errorDetails: errorMessage, startTime, endTime });

      if (this.context) {
        MonitoringService.logMetric({
          code: IobTokenStepToMonitoringCodeMap[this.context.tokenStep],
          status: 'error',
          error: { message: errorMessage },
          responseTime,
        });
      }

      throw new Error(`IOB Token Error: ${errorMessage}`);
    }
  }

  /**
   * Get a valid access token (from cache or fetch new)
   */
  public async getAccessToken(): Promise<string> {
    const tokenResponse = await this.fetchToken();
    return tokenResponse.access_token;
  }

  /**
   * Get the authorization header value
   */
  public async getAuthorizationHeader(): Promise<string> {
    const accessToken = await this.getAccessToken();
    return `Bearer ${accessToken}`;
  }
}
