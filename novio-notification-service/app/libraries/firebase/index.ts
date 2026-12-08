import { type AndroidConfig, type ApnsConfig } from 'firebase-admin/messaging';

import Firebase from './base.js';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { LoggingIdentifierEnum, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import CommonHelper from '#helpers/common';
import CustomerDeviceDetail from '#models/customer_device_detail';
import { type RetryMetadata } from '#types/core';
import NovioNotificationLog from '#libraries/logger/novio_logging/index';

export type FirebaseRequestPayload = {
  notification: {
    title: string;
    body: string;
    imageUrl?: string;
  };
  android?: AndroidConfig;
  apns?: ApnsConfig;
  data: { [key: string]: string };
  token: string;
};

const CHANNEL = NotificationChannelEnum.FIREBASE;
const TYPE = NotificationTypeEnum.FIREBASE;
const MONITORING_CODE = MonitoringCode.FIREBASE_SEND_NOTIFICATION;

/**
 * `log()`/`storeError()` here used to be a private, near-duplicate copy of
 * what already exists in `NovioNotificationLog` (built for the CleverTap
 * uploaders). That logic isn't CleverTap-specific — it's generic
 * "notify monitoring + persist a failure log" behavior — so this class now
 * composes the same `NovioNotificationLog` instead of re-implementing it.
 */
class FirebaseNotificationService {
  private readonly logger: NovioNotificationLog;

  constructor() {
    this.logger = new NovioNotificationLog();
  }

  /**
   * Times and performs the actual Firebase send. Both `sendNotification()`
   * and `retryNotification()` previously duplicated this hrtime-start /
   * send / hrtime-end block; now there's one copy.
   */
  private async invoke(payload: FirebaseRequestPayload): Promise<{ response: unknown; responseTime: number }> {
    const hrStart = process.hrtime.bigint();
    const firebase = Firebase.getInstance();
    const response = await firebase.messaging().send(payload);
    const hrEnd = process.hrtime.bigint();

    return { response, responseTime: CommonHelper.ms(hrStart, hrEnd) };
  }

  public async sendNotification({
    payload,
    novioCode,
    eventId,
    idempotencyKey,
    timestamp,
    version,
    retry,
    notificationRequest,
  }: {
    payload: FirebaseRequestPayload;
    novioCode?: string;
    eventId?: string;
    idempotencyKey?: string;
    timestamp?: number;
    version?: number;
    retry?: RetryMetadata;
    notificationRequest?: Record<string, unknown>;
  }): Promise<void> {
    try {
      const customerDeviceDetail = await CustomerDeviceDetail.findOne({
        novioCode,
      });
      if (!customerDeviceDetail) {
        throw new Error(`CustomerDeviceDetail not found for novioCode: ${novioCode}`);
      }
      const notificationPayload: FirebaseRequestPayload = {
        ...payload,
        token: customerDeviceDetail.token,
      };

      const { response, responseTime } = await this.invoke(notificationPayload);

      await this.logger.logMetric(MONITORING_CODE, novioCode || '', {
        responseTime,
        success: true,
        request: payload,
        response: { response },
        error: {},
      });
      await this.logger.novioLogger({
        payload,
        novioCode,
        idempotencyKey,
        identifier: LoggingIdentifierEnum.FIREBASE_NOTIFICATION,
        timestampInMillis: timestamp,
        version,
        retry,
        isFailed: false,
        type: TYPE,
        response,
        channel: CHANNEL,
      });
    } catch (error) {
      await this.logger.storeFailure({
        channel: CHANNEL,
        type: TYPE,
        eventId,
        version,
        idempotencyKey,
        novioCode,
        timestamp,
        notificationRequest,
        request: payload,
        errorDetails: CommonHelper.collectionToString(error),
        retry,
        error,
      });

      await this.logger.novioLogger({
        payload,
        novioCode,
        idempotencyKey,
        identifier: LoggingIdentifierEnum.FIREBASE_NOTIFICATION,
        timestampInMillis: 0,
        version,
        retry,
        isFailed: true,
        errorMessage: CommonHelper.collectionToString(error),
        type: TYPE,
        channel: CHANNEL,
      });

      await this.logger.logMetric(MONITORING_CODE, novioCode || '', {
        responseTime: 0,
        success: false,
        request: payload,
        response: {},
        error: error as Record<string, unknown>,
      });
    }
  }
}

export default new FirebaseNotificationService();
