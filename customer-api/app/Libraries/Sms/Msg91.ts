import axios, { AxiosRequestConfig } from 'axios';
import Config from '@ioc:Adonis/Core/Config';
import { SmsConfig, SmsOptions } from 'App/Libraries/Sms';

export default class Msg91 {
  public static get url(): string {
    return `https://api.msg91.com/api/v2/sendsms?DLT_TE_ID=DLT_TEMPLATE_ID`;
  }

  public static getRequestConfig(options: SmsOptions): AxiosRequestConfig {
    const smsConfig = Config.get('sms') as SmsConfig;
    return {
      method: 'POST',
      url: this.url.replace('DLT_TEMPLATE_ID', options.dltTemplateId),
      data: {
        sender: smsConfig.msg91SenderId,
        route: 4,
        country: 91,
        unicode: 0,
        sms: [{ message: options.text, to: [options.mobile] }],
      },
      headers: {
        authkey: smsConfig.msg91Key,
        'Content-Type': 'application/json',
      },
    };
  }

  public static async send(options: SmsOptions): Promise<Record<string, unknown>> {
    const requestConfig = this.getRequestConfig(options);
    const response = await axios.request(requestConfig);
    return response.data;
  }
}
