import { SmsTypeEnum } from 'App/Models/SmsLog';
import axios, { AxiosRequestConfig } from 'axios';
import Config from '@ioc:Adonis/Core/Config';
import { SmsConfig, SmsOptions } from 'App/Libraries/Sms';

const smsTypes = {
  [SmsTypeEnum.OTP]: 'OTP',
  [SmsTypeEnum.TRANSACTION]: 'TXN',
};
export default class Kaleyra {
  private static get config(): SmsConfig {
    return Config.get('sms');
  }

  public static get url(): string {
    return `https://api.kaleyra.io/v1/${this.config.kaleyraSecurityIdentifier}/messages`;
  }

  public static getSmsType(type: SmsTypeEnum = SmsTypeEnum.TRANSACTION): string {
    return smsTypes[type];
  }

  public static getRequestConfig(options: SmsOptions): AxiosRequestConfig {
    const type = this.getSmsType(options?.type);
    return {
      method: 'POST',
      url: this.url,
      data: new URLSearchParams({
        to: `91${options.mobile}`,
        sender: this.config.kaleyraSenderId,
        source: 'API',
        type,
        body: options.text,
        template_id: options.dltTemplateId,
      }).toString(),
      headers: {
        'api-key': this.config.kaleyraKey,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    };
  }

  public static async send(options: SmsOptions): Promise<Record<string, unknown>> {
    const requestConfig = this.getRequestConfig(options);
    const response = await axios.request(requestConfig);
    return response.data;
  }
}
