import { KafkaTopic, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { type NotificationMessage } from '#types/core';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import clevertapService from '#services/clevertap_service';
import firebaseService from '#services/firebase_service';
import mixpanelService from '#services/mixpanel_service';
import smsService from '#services/sms_service';
import emailService from '#services/email_service';
import whatsappService from '#services/whatsapp_service';
import whatsappOptinService from '#services/whatsapp_optin_service';
import { Logger } from '@adonisjs/core/logger';
import { MonitoringCode } from '#contracts/enums/monitoring_code';

const logger = new Logger({ enabled: true });

export class NotificationConsumerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.NOTIFICATION.NOVIO_ALL_NOTIFICATION_TOPIC;

  public async process(message: NotificationMessage): Promise<boolean> {
    const channel = message.channel;
    switch (channel) {
      case NotificationChannelEnum.FIREBASE:
        await firebaseService.sendNotification(message);
        break;
      case NotificationChannelEnum.CLEVER_TAP:
        await clevertapService.sendEvent(message);
        break;
      case NotificationChannelEnum.MIX_PANEL:
        await mixpanelService.sendEvent(message);
        break;
      case NotificationChannelEnum.SMS:
        await smsService.send(message);
        break;
      case NotificationChannelEnum.EMAIL:
        await emailService.send(message);
        break;
      case NotificationChannelEnum.WHATSAPP:
        await whatsappService.send(message);
        break;
      case NotificationChannelEnum.WHATSAPP_OPTIN:
        await whatsappOptinService.send(message);
        break;
      default:
        logger.error({
          payload: message,
          code: MonitoringCode.NOVIO_NOTIFICATION_CONSUMER,
          message: `Unsupported notification channel: ${channel}`,
        });
    }
    return true;
  }
}
