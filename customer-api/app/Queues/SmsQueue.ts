import Application from '@ioc:Adonis/Core/Application';
import Event from '@ioc:Adonis/Core/Event';
import View from '@ioc:Adonis/Core/View';

import { DateTime } from 'luxon';
import path from 'path';

import { BaseKafkaQueue } from './BaseKafkaQueue';
import SmsLog, { SmsTypeEnum } from 'App/Models/SmsLog';
import Sms from 'App/Libraries/Sms';
import Utils from 'App/Utils/Utils';
import Config from '@ioc:Adonis/Core/Config';
import { SmsConfig } from 'App/Libraries/Sms';
import { SmsTemplateEnum } from 'Contracts/enums/SmsTemplateEnum';
import SmsTemplate from 'App/Models/SmsTemplate';
import { SmsErrorCodeEnum } from 'Contracts/enums/ErrorCode';

export type SmsQueueOptions = {
  template: SmsTemplateEnum;
  mobile: string | number;
  type?: SmsTypeEnum;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  params?: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
  };
};

type PayloadType = { smsLogId: number };

class SmsQueue extends BaseKafkaQueue<PayloadType> {
  private mobileAllowList: number[];

  public get config(): SmsConfig {
    return Config.get('sms');
  }

  public getSmsErrorCode(error: Record<string, string>): string | undefined {
    for (const [key, errorMessage] of Object.entries(SmsErrorCodeEnum)) {
      const regex = new RegExp(errorMessage);
      if (error?.message && regex.test(error.message)) {
        return key;
      }
    }
    return;
  }

  public async send(options: SmsQueueOptions): Promise<void> {
    const type = options?.type ?? SmsTypeEnum.TRANSACTION;
    const smsLog = await SmsLog.create({
      template: options.template,
      mobile: options.mobile as number,
      params: options.params,
      type,
    });
    try {
      await this.add({ smsLogId: smsLog.id });
    } catch (error) {
      Object.assign(smsLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      await smsLog.save();
    }
  }

  public async process({ smsLogId }: PayloadType): Promise<boolean> {
    const smsLog = await SmsLog.find(smsLogId);

    if (!smsLog) {
      return false;
    }

    const template = await SmsTemplate.findBy('name', smsLog.template);

    if (!template) {
      smsLog.error = true;
      smsLog.errorAt = DateTime.local();
      smsLog.errorDetails = 'Invalid Template';
      await smsLog.save();
      return false;
    }

    if (!template.isActive) {
      smsLog.error = true;
      smsLog.errorAt = DateTime.local();
      smsLog.errorDetails = 'Inactive Template';
      await smsLog.save();
      return false;
    }

    try {
      View.registerTemplate(`_ST_${template.name}`, {
        template: template.text,
      });
    } catch (error) {}

    const truncatedParams = Utils.recursiveTruncate(smsLog.params);
    let smsText;
    try {
      smsText = await View.render(`_ST_${template.name}`, truncatedParams);

      const isMobileInAllowList = await this.isMobileInAllowList(smsLog.mobile);
      if (!isMobileInAllowList) {
        throw { message: 'Mobile number is not in the allow list.' };
      }

      const response = await Sms.send({
        mobile: smsLog.mobile,
        text: smsText,
        dltTemplateId: template.dltTemplateId,
        type: smsLog.type,
      });

      Object.assign(smsLog, {
        text: smsText,
        sent: true,
        sentAt: DateTime.local(),
        response: response,
        provider: this.config.smsProvider,
      });
      await smsLog.save();
    } catch (error) {
      error.code = this.getSmsErrorCode(error);
      if (error.code) {
        Event.emit('log-object', { error, context: 'sms', message: 'sms-error' });
      }
      Object.assign(smsLog, {
        text: smsText,
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
        provider: this.config.smsProvider,
      });
      await smsLog.save();
      return false;
    }
    return true;
  }

  private async isMobileInAllowList(mobile: number): Promise<boolean> {
    if (Utils.isProduction()) {
      return true;
    }
    try {
      if (this.mobileAllowList === undefined) {
        const filePath = path.join(Application.appRoot, '/.data/mobile-allowlist.json');
        this.mobileAllowList = (await import(filePath)).default;
      }
      return this.mobileAllowList.includes(mobile);
    } catch (error) {
      throw { message: 'Mobile number is not in the allow list.' };
    }
  }
}

export default new SmsQueue();
