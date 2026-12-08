import View from '@ioc:Adonis/Core/View';
import FirebaseService from 'App/Libraries/Firebase/Notifications/index';
import NotificationLog from 'App/Models/NotificationLog';
import NotificationTemplate from 'App/Models/NotificationTemplate';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';

export enum OliveNotificationPriorityEnum {
  NORMAL = 'normal',
  HIGH = 'high',
}
export type NotificationQueueOptions = {
  template: string;
  token: string;
  deviceId?: string;
  params?: {
    priority: OliveNotificationPriorityEnum;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
  };
  customerId: number;
};

type PayloadType = { notificationLogId: number };

class NotificationQueue extends BaseKafkaQueue<PayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ notificationLogId }: PayloadType, error: any): Promise<void> {
    await NotificationLog.validateUpdate(notificationLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: Utils.collectionToString(error),
    });
  }

  public async send(options: NotificationQueueOptions): Promise<void> {
    const notificationLog = await NotificationLog.validateCreate({
      template: options.template,
      token: options.token,
      deviceId: options.deviceId,
      customerId: options.customerId,
      params: options.params,
    });
    try {
      await this.add({ notificationLogId: notificationLog.id });
    } catch (error) {
      await this.storeError({ notificationLogId: notificationLog.id }, error);
    }
  }

  public async process({ notificationLogId }: PayloadType): Promise<boolean> {
    if (!notificationLogId) {
      return false;
    }

    const notificationLog = await NotificationLog.find(notificationLogId);

    if (!notificationLog) {
      return false;
    }

    const template = await NotificationTemplate.findOneBy({ name: notificationLog.template });

    if (!template) {
      this.storeError({ notificationLogId: notificationLog.id }, 'Invalid Template');
      return false;
    }

    if (!template.isActive) {
      this.storeError({ notificationLogId: notificationLog.id }, 'Inactive Template');
      return false;
    }

    try {
      View.registerTemplate(`_NTT_${template.name}`, {
        template: template.title,
      });
      View.registerTemplate(`_NTB_${template.name}`, {
        template: template.body,
      });
    } catch (error) {}

    const notificationTitle = await View.render(`_NTT_${template.name}`, notificationLog.params);
    const notificationBody = await View.render(`_NTB_${template.name}`, notificationLog.params);

    const data = {
      channel_id: notificationLog.params?.channelId,
      screen: notificationLog.params?.screen,
      mode: notificationLog.params?.mode,
    };

    try {
      const response = await FirebaseService.sendNotification({
        notification: {
          title: notificationTitle,
          body: notificationBody,
          ...(template.imageUrl ? { imageUrl: template.imageUrl } : {}),
        },
        android: {
          notification: {
            channelId: notificationLog.params?.channelId,
          },
          priority: notificationLog.params?.priority || OliveNotificationPriorityEnum.NORMAL,
        },
        apns: {
          headers: {
            'apns-priority': notificationLog.params?.priority === OliveNotificationPriorityEnum.HIGH ? '10' : '5',
          },
        },
        data,
        token: notificationLog.token,
      });

      await NotificationLog.validateUpdate(notificationLogId, {
        title: notificationTitle,
        body: notificationBody,
        imageUrl: template.imageUrl,
        data,
        sent: true,
        sentAt: DateTime.local(),
        response: Utils.collectionToString(response),
        responseRaw: response,
      });
    } catch (error) {
      await NotificationLog.validateUpdate(notificationLogId, {
        title: notificationTitle,
        body: notificationBody,
        imageUrl: template.imageUrl,
        data,
        error: true,
        errorAt: DateTime.local(),
        errorDetails: Utils.collectionToString(error),
      });

      return false;
    }

    return true;
  }
}

export default new NotificationQueue();
