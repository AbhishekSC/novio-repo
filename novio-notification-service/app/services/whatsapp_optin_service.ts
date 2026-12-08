import { type NotificationMessage } from '../../contracts/types/core.ts';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { WhatsappOptinConsumerHandler } from '#kafkaHandler/whatsapp_optin_consumer_handler';

class WhatsappOptinService {
  private readonly handler = new WhatsappOptinConsumerHandler();

  public async send(data: NotificationMessage): Promise<void> {
    if (data.channel === NotificationChannelEnum.WHATSAPP_OPTIN) {
      await this.handler.process({
        ...data.payload,
        novioCode: data.payload.novioCode ?? data.novioCode,
      });
    }
  }
}

export default new WhatsappOptinService();
