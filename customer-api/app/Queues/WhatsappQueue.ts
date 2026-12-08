import { BaseKafkaQueue } from './BaseKafkaQueue';
import { DateTime } from 'luxon';
import View from '@ioc:Adonis/Core/View';
import Whatsapp from 'App/Libraries/Whatsapp';
import { WhatsappTemplateEnum } from 'Contracts/enums/WhatsappTemplateEnum';
import WhatsappLog from 'App/Models/WhatsappLog';
import WhatsappTemplate from 'App/Models/WhatsappTemplate';
import WhatsappOptinLog from 'App/Models/WhatsappOptinLog';

export type WhatsappQueueOptions = {
  template: WhatsappTemplateEnum;
  mobile: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  params?: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
  };
};

type PayloadType = { whatsappLogId: number };

class WhatsappQueue extends BaseKafkaQueue<PayloadType> {
  public async send(options: WhatsappQueueOptions): Promise<void> {
    const whatsappLog = await WhatsappLog.create({
      template: options.template,
      mobile: options.mobile,
      params: options.params,
    });

    try {
      await this.add({ whatsappLogId: whatsappLog.id });
    } catch (error) {
      Object.assign(whatsappLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      await whatsappLog.save();
    }
  }

  protected async process({ whatsappLogId }: PayloadType): Promise<boolean> {
    const whatsappLog = await WhatsappLog.find(whatsappLogId);

    if (!whatsappLog) {
      return false;
    }

    const template = await WhatsappTemplate.findBy('name', whatsappLog.template);

    if (!template) {
      whatsappLog.error = true;
      whatsappLog.errorAt = DateTime.local();
      whatsappLog.errorDetails = 'Invalid Template';
      await whatsappLog.save();
      return false;
    }

    if (!template.isActive) {
      whatsappLog.error = true;
      whatsappLog.errorAt = DateTime.local();
      whatsappLog.errorDetails = 'Inactive Template';
      await whatsappLog.save();
      return false;
    }

    const whatsappOptinLog = await WhatsappOptinLog.findOneBy({ mobile: whatsappLog.mobile });
    const isOptedIn = whatsappOptinLog && whatsappOptinLog.success === true ? true : false;

    if (!isOptedIn) {
      whatsappLog.error = true;
      whatsappLog.errorAt = DateTime.local();
      whatsappLog.errorDetails = 'Mobile Not in Optin';
      await whatsappLog.save();
      return false;
    }

    try {
      View.registerTemplate(`_WT_${template.name}`, {
        template: template.text,
      });
    } catch (error) {}

    const whatsappText = await View.render(`_WT_${template.name}`, whatsappLog.params);

    try {
      const templateId = template.templateId || template.name;
      const response = await Whatsapp.send({
        mobile: whatsappLog.mobile,
        template: {
          templateId: templateId.toLowerCase(),
          parameterValues: whatsappLog.params.parameterValues,
        },
      });
      Object.assign(whatsappLog, {
        text: whatsappText,
        sent: true,
        sentAt: DateTime.local(),
        response,
      });
      await whatsappLog.save();
    } catch (error) {
      Object.assign(whatsappLog, {
        text: whatsappText,
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      await whatsappLog.save();
      return false;
    }

    return true;
  }
}

export default new WhatsappQueue();
