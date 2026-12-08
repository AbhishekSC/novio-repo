import axios, { type AxiosResponse, isAxiosError } from 'axios';
import CommonHelper from '#helpers/common';
import whatsappConfig from '#config/whatsapp';

export type WhatsappSendOptions = {
  to: string;
  templateId: string;
  languageCode?: string;
  parameterValues: Record<string, string> | string[];
};

export type WhatsappOptinOptions = {
  mobile: string;
};

export type WhatsappProviderResult = {
  response: unknown;
  responseTime: number;
  isFailed: boolean;
};

/**
 * WABA provider (RouteMobile / instaalerts). Request shapes mirror customer-api
 * `app/Libraries/Whatsapp/index.ts`.
 *
 * - `send()`  -> RCM API, sends a pre-approved template message.
 * - `optin()` -> vapi API, registers a mobile number with the WABA account.
 *
 * Both return the uniform `{ response, responseTime, isFailed }` contract used
 * by every provider in this service.
 */
export class WhatsappProvider {
  private readonly config = whatsappConfig;

  public async send(options: WhatsappSendOptions): Promise<WhatsappProviderResult> {
    const url = `${this.config.baseUrl}/services/rcm/sendMessage`;
    const body = {
      message: {
        channel: this.config.channel,
        content: {
          preview_url: false,
          shorten_url: false,
          type: 'TEMPLATE',
          template: {
            templateId: options.templateId.toLowerCase(),
            ...(options.languageCode ? { languageCode: options.languageCode } : {}),
            parameterValues: options.parameterValues,
          },
        },
        sender: { from: this.config.sourceNumber },
        recipient: {
          to: CommonHelper.normalizeMobile(options.to),
          recipient_type: 'individual',
        },
      },
      metaData: { version: this.config.version },
    };

    return this.query(url, body, {
      Authentication: `Bearer ${this.config.accessKey}`,
      'Content-Type': 'application/json',
    });
  }

  public async optin(options: WhatsappOptinOptions): Promise<WhatsappProviderResult> {
    const url = `${this.config.optinBaseUrl}/optin`;
    const body = {
      action: 'optin',
      pin: this.config.accessKey,
      optinid: this.config.sourceNumber,
      mobile: CommonHelper.normalizeMobile(options.mobile),
    };

    return this.query(url, body, { 'Content-Type': 'application/json' });
  }

  private async query(
    url: string,
    body: Record<string, unknown>,
    headers: Record<string, string>,
  ): Promise<WhatsappProviderResult> {
    const hrStart = process.hrtime.bigint();
    const response = await this.request(url, body, headers);
    const hrEnd = process.hrtime.bigint();

    return {
      response: response?.data ?? {},
      responseTime: CommonHelper.ms(hrStart, hrEnd),
      isFailed: response.status >= 400,
    };
  }

  private async request(
    url: string,
    body: Record<string, unknown>,
    headers: Record<string, string>,
  ): Promise<AxiosResponse> {
    try {
      return await axios.post(url, body, {
        timeout: this.config.httpTimeoutMs,
        headers,
      });
    } catch (error) {
      if (isAxiosError(error) && error.response) {
        return error.response;
      }
      throw error;
    }
  }
}
