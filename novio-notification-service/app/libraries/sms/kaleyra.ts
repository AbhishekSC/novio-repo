import { type AxiosResponse } from 'axios';
import CommonHelper from '#helpers/common';
import smsConfig from '#config/sms';
import { SmsProvider, type SmsSendOptions } from './base.js';

/**
 * Kaleyra SMS provider. Request shape mirrors customer-api
 * `app/Libraries/Sms/Kaleyra.ts`.
 */
export class KaleyraSmsProvider extends SmsProvider {
  private readonly config = smsConfig.kaleyra;

  protected buildRequest(options: SmsSendOptions): {
    url: string;
    body: string;
    headers: Record<string, string>;
  } {
    return {
      url: `${this.config.baseUrl}/v1/${this.config.securityIdentifier}/messages`,
      body: new URLSearchParams({
        to: CommonHelper.normalizeMobile(options.to),
        sender: options.senderId || this.config.senderId,
        source: 'API',
        type: options.type === 'OTP' ? 'OTP' : 'TXN',
        body: options.text,
        template_id: options.dltTemplateId,
      }).toString(),
      headers: {
        'api-key': this.config.key,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    };
  }

  protected isFailure(response: AxiosResponse): boolean {
    return response.status >= 400 || Boolean((response.data as { error?: unknown })?.error);
  }
}
