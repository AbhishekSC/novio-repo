import axios, { AxiosRequestConfig } from 'axios';
import Config from '@ioc:Adonis/Core/Config';

export type WhatsappOptinOptions = {
  mobile: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};

export type WhatsappOptions = {
  mobile: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  template: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};

export type WhatsappConfig = {
  accessKey: string;
  sourceNumber: number;
  channel: string;
  version: string;
};

export default class Whatsapp {
  public static get optinUrl(): string {
    return 'https://vapi.instaalerts.zone/optin';
  }

  public static get rcmUrl(): string {
    return 'https://rcmapi.instaalerts.zone/services/rcm/sendMessage';
  }

  public static async optin(options: WhatsappOptinOptions): Promise<Record<string, unknown>> {
    const whatsappConfig = Config.get('whatsapp') as WhatsappConfig;
    const requestConfig: AxiosRequestConfig = {
      method: 'POST',
      url: this.optinUrl,
      data: {
        action: 'optin',
        pin: whatsappConfig.accessKey,
        optinid: whatsappConfig.sourceNumber,
        mobile: '91' + options.mobile,
      },
    };
    const { data } = await axios.request(requestConfig);
    return data;
  }

  public static async send(options: WhatsappOptions): Promise<Record<string, unknown>> {
    const whatsappConfig = Config.get('whatsapp') as WhatsappConfig;

    const TEN_SECONDS = 1000 * 10;

    const requestConfig: AxiosRequestConfig = {
      method: 'POST',
      url: this.rcmUrl,
      timeout: TEN_SECONDS,
      data: {
        message: {
          channel: whatsappConfig.channel,
          content: {
            preview_url: false,
            shorten_url: false,
            type: 'TEMPLATE',
            template: options.template,
          },
          sender: {
            from: whatsappConfig.sourceNumber,
          },
          recipient: {
            to: '91' + options.mobile,
            recipient_type: 'individual',
          },
        },
        metaData: {
          version: whatsappConfig.version,
        },
      },
      headers: {
        Authentication: `Bearer ${whatsappConfig.accessKey}`,
        'content-Type': 'application/json',
      },
    };
    const { data } = await axios.request(requestConfig);
    return data;
  }
}
