import { type AxiosResponse } from 'axios';
import CommonHelper from '#helpers/common';
import smsConfig from '#config/sms';
import { SmsProvider, type SmsSendOptions } from './base.js';

/**
 * MSG91 SMS provider. Request shape mirrors customer-api
 * `app/Libraries/Sms/Msg91.ts`. MSG91 v2 returns HTTP 200 with
 * `{ type: 'error' }` on failure, so the body is checked explicitly.
 */
export class Msg91SmsProvider extends SmsProvider {
  private readonly config = smsConfig.msg91;

  protected buildRequest(options: SmsSendOptions): {
    url: string;
    body: Record<string, unknown>;
    headers: Record<string, string>;
  } {
    return {
      url: `${this.config.baseUrl}/api/v2/sendsms?DLT_TE_ID=${encodeURIComponent(options.dltTemplateId)}`,
      body: {
        sender: options.senderId || this.config.senderId,
        route: 4,
        country: 91,
        unicode: 0,
        sms: [
          {
            message: options.text,
            to: [CommonHelper.normalizeMobile(options.to)],
          },
        ],
      },
      headers: {
        authkey: this.config.key,
        'Content-Type': 'application/json',
      },
    };
  }

  protected isFailure(response: AxiosResponse): boolean {
    return response.status >= 400 || (response.data as { type?: string })?.type === 'error';
  }
}
