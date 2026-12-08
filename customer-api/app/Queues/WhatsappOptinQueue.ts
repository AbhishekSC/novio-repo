import { BaseKafkaQueue } from './BaseKafkaQueue';
import WhatsappOptinLog from 'App/Models/WhatsappOptinLog';
import { DateTime } from 'luxon';
import Whatsapp from 'App/Libraries/Whatsapp';

export type WhatsappOptinQueueOptions = {
  mobile: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  params?: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
  };
};

type PayloadType = { whatsappOptinLogId: number };

class WhatsappOptinQueue extends BaseKafkaQueue<PayloadType> {
  public async send(options: WhatsappOptinQueueOptions): Promise<void> {
    const whatsappOptinLog = await this.createLog(options);
    try {
      await this.add({ whatsappOptinLogId: whatsappOptinLog.id });
    } catch (error) {
      Object.assign(whatsappOptinLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      await whatsappOptinLog.save();
    }
  }

  private async createLog(options: WhatsappOptinQueueOptions): Promise<WhatsappOptinLog> {
    const whatsappOptinLog = await WhatsappOptinLog.findOneBy({
      mobile: options.mobile,
    });
    if (whatsappOptinLog && whatsappOptinLog?.success === false) {
      await WhatsappOptinLog.destroy(whatsappOptinLog.id);
    }
    if (whatsappOptinLog?.success) {
      return whatsappOptinLog;
    }
    return WhatsappOptinLog.create({
      mobile: options.mobile,
      params: options.params,
    });
  }

  public async sendInstant(options: WhatsappOptinQueueOptions): Promise<{ log: WhatsappOptinLog; status: boolean }> {
    const whatsappOptinLog = await this.createLog(options);
    return {
      log: whatsappOptinLog,
      status: await this.processInternal(whatsappOptinLog.id),
    };
  }

  public async process({ whatsappOptinLogId }: PayloadType): Promise<boolean> {
    return this.processInternal(whatsappOptinLogId);
  }

  public async processInternal(id: number): Promise<boolean> {
    const whatsappOptinLog = await WhatsappOptinLog.find(id);

    if (!whatsappOptinLog) {
      return false;
    }

    try {
      const response = await Whatsapp.optin({
        mobile: whatsappOptinLog.mobile,
      });
      Object.assign(whatsappOptinLog, {
        success: true,
        successAt: DateTime.local(),
        response,
      });
      await whatsappOptinLog.save();
    } catch (error) {
      Object.assign(whatsappOptinLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      await whatsappOptinLog.save();
      return false;
    }

    return true;
  }
}

export default new WhatsappOptinQueue();
