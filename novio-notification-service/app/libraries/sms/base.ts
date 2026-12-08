import axios, { type AxiosResponse, isAxiosError } from 'axios';
import CommonHelper from '#helpers/common';
import smsConfig from '#config/sms';

export type SmsNotificationType = 'OTP' | 'TRANSACTION' | 'PROMOTION';

export type SmsSendOptions = {
  to: string;
  text: string;
  dltTemplateId: string;
  senderId?: string;
  type: SmsNotificationType;
};

export type SmsProviderResult = {
  response: unknown;
  responseTime: number;
  isFailed: boolean;
};

type SmsProviderRequest = {
  url: string;
  body: unknown;
  headers: Record<string, string>;
};

/**
 * Mirrors the axios-client shape of `app/libraries/clevertap/base.ts`:
 * each concrete provider only supplies how to build the request and how to
 * read a failure out of the response. `send()` times the call and normalises
 * the outcome into `{ response, responseTime, isFailed }`.
 */
export abstract class SmsProvider {
  protected abstract buildRequest(options: SmsSendOptions): SmsProviderRequest;

  protected abstract isFailure(response: AxiosResponse): boolean;

  public async send(options: SmsSendOptions): Promise<SmsProviderResult> {
    const { url, body, headers } = this.buildRequest(options);
    const hrStart = process.hrtime.bigint();
    const response = await this.query(url, body, headers);
    const hrEnd = process.hrtime.bigint();

    return {
      response: response?.data ?? {},
      responseTime: CommonHelper.ms(hrStart, hrEnd),
      isFailed: this.isFailure(response),
    };
  }

  protected async query(url: string, body: unknown, headers: Record<string, string>): Promise<AxiosResponse> {
    try {
      return await axios.post(url, body, {
        headers,
        timeout: smsConfig.httpTimeoutMs,
      });
    } catch (error) {
      if (isAxiosError(error) && error.response) {
        return error.response;
      }
      throw error;
    }
  }
}
