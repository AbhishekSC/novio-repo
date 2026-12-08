import Kaleyra from 'App/Libraries/Sms/Kaleyra';
import Msg91 from 'App/Libraries/Sms/Msg91';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { SmsProviderEnum } from 'Contracts/enums/Sms';
import { SmsTypeEnum } from 'App/Models/SmsLog';
import Config from '@ioc:Adonis/Core/Config';

export type SmsOptions = {
  mobile: string | number;
  text: string;
  dltTemplateId: string;
  type?: SmsTypeEnum;
};

export type SmsConfig = {
  smsProvider: string;
  msg91SenderId: string;
  msg91Key: string;
  kaleyraSenderId: string;
  kaleyraSecurityIdentifier: string;
  kaleyraKey: string;
};

export default class Sms {
  public static get config(): SmsConfig {
    return Config.get('sms');
  }

  public static get isKaleyra(): boolean {
    return this.config.smsProvider === SmsProviderEnum.KALEYRA;
  }

  public static get isMsg91(): boolean {
    return this.config.smsProvider === SmsProviderEnum.MSG91;
  }

  public static async send(options: SmsOptions): Promise<Record<string, unknown>> {
    if (this.isKaleyra) {
      return Kaleyra.send(options);
    } else if (this.isMsg91) {
      return Msg91.send(options);
    }
    throw new UnProcessableException('Unknown Sms Provider.Cannot send sms.');
  }
}
