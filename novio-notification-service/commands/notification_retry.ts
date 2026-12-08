import { BaseCommand } from '@adonisjs/core/ace';
import type { CommandOptions } from '@adonisjs/core/types/ace';
import { DateTime } from 'luxon';
import { type CountType, type NotificationMessage } from '../contracts/types/core.ts';
import NotificationLog from '#models/notification_log';
import CommonHelper from '#helpers/common';
import { NotificationStatusEnum } from '#contracts/enums/core';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import NotificationProducer from '#producers/notification_producer';

export default class NotificationRetry extends BaseCommand {
  static readonly initialRetryDelayInMin = 5; // 5 minutes

  static readonly commandName = 'notification:retry';

  static readonly description = 'Retry failed notifications';

  static readonly options: CommandOptions = {
    startApp: true,
  };

  async run(): Promise<void> {
    this.logger.info('PROCESS STARTED');

    const batchSize = 1000;

    const [{ count }] = (await this.getFailedNotificationData({
      countOnly: true,
    })) as CountType[];

    if (!count) {
      this.logger.info('No failed notifications found');
      return;
    }

    const totalRecords = Number(count);
    const totalPages = Math.ceil(totalRecords / batchSize);

    for (let page = 0; page < totalPages; page++) {
      const offset = page * batchSize;
      const failedNotifications = (await this.getFailedNotificationData({
        offset,
        limit: batchSize,
      })) as NotificationLog[];

      for (const [index, notification] of failedNotifications.entries()) {
        try {
          await this.retryNotification(notification);
        } catch (error) {
          this.logger.error(
            `Failed to retry notification with id: ${notification.id}. Error: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        this.logger.logUpdate(`PROGRESS: ${CommonHelper.getProgressBar(index + offset + 1, totalRecords)}`);
      }
    }

    this.logger.info('PROCESS COMPLETED');
  }

  private async getFailedNotificationData({
    countOnly,
    offset,
    limit,
  }: {
    countOnly?: boolean;
    offset?: number;
    limit?: number;
  }): Promise<CountType[] | NotificationLog[]> {
    const correctDate = DateTime.now().toSQL({ includeOffset: false });
    if (!correctDate) {
      throw new Error('Failed to generate current SQL timestamp');
    }

    const query = NotificationLog.query()
      .where(NotificationLog.columnName('status'), NotificationStatusEnum.FAILED)
      .andWhere((subQuery) => {
        subQuery
          .where((firebaseQuery) => {
            firebaseQuery
              .where(NotificationLog.columnName('channel'), NotificationChannelEnum.FIREBASE)
              .andWhere(
                NotificationLog.columnName('retryCount'),
                '<',
                CommonHelper.FIREBASE_NOTIFICATION_MAX_RETRY_COUNT,
              );
          })
          .orWhere((otherChannelQuery) => {
            otherChannelQuery
              .whereNot(NotificationLog.columnName('channel'), NotificationChannelEnum.FIREBASE)
              .andWhere(NotificationLog.columnName('retryCount'), '<=', CommonHelper.NOTIFICATION_MAX_RETRY_COUNT);
          });
      })
      .andWhere((subQuery) => {
        subQuery
          .whereNull(NotificationLog.columnName('nextRetryAt'))
          .orWhere(NotificationLog.columnName('nextRetryAt'), '<=', correctDate);
      });

    if (countOnly) {
      const result = await query.pojo<CountType>().count('* as count');
      return result as unknown as CountType[];
    }

    return query
      .offset(offset ?? 0)
      .limit(limit ?? 1000)
      .orderBy(NotificationLog.columnName('createdAt'), 'asc');
  }

  public async retryNotification(notification: NotificationLog): Promise<void> {
    const request = notification.request as unknown as NotificationMessage;

    if (!request?.channel) {
      throw new Error(`Notification ${notification.id} has no valid request payload to retry`);
    }

    const currentRetryCount = (notification.retryCount ?? 0) + 1;
    const nextRetryAt = this.getNextRetryTime(currentRetryCount, notification.nextRetryAt as unknown as string);

    const retryMessage: NotificationMessage = {
      ...request,
      retry: {
        retryCount: currentRetryCount,
        nextRetryAt: nextRetryAt.toMillis(),
        meta: notification.meta?.attemptedList ?? [],
      },
    };

    await NotificationProducer.send(retryMessage);
    await notification.delete();
  }

  private getNextRetryTime(retryCount: number, lastRetryAt?: string): DateTime {
    const delay = NotificationRetry.initialRetryDelayInMin * Math.pow(2, retryCount - 1);
    return lastRetryAt
      ? DateTime.fromISO(lastRetryAt).plus({ minutes: delay })
      : DateTime.now().plus({ minutes: delay });
  }
}
