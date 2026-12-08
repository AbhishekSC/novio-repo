import { type LoggingIdentifierEnum, type NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { type MonitoringCode } from '#contracts/enums/monitoring_code';
import NotificationLog from '#models/notification_log';
import MonitoringService from '#services/monitoring_service';
import { DateTime } from 'luxon';
import { NotificationTypeEnum } from '../../clevertap/contracts/enum/index.ts';
import { NotificationStatusEnum } from '#contracts/enums/core';
import { type RetryMetadata, type NotificationAttemptEntry } from '#types/core';
import CommonHelper from '#helpers/common';
import NovioLoggingProducer from '#producers/novio_logging_producer';

/**
 * Encapsulates monitoring + failure-log persistence so uploaders don't
 * duplicate that logic. Injected into uploaders (composition).
 */
class NotificationLogger {
  public async logMetric(
    code: MonitoringCode,
    novioCode: string,
    params: {
      responseTime: number;
      success: boolean;
      request: Record<string, unknown>;
      response: Record<string, unknown>;
      error: Record<string, unknown>;
      idempotencyKey?: string;
    },
  ): Promise<void> {
    try {
      await MonitoringService.logMetric({
        code,
        novioCode,
        responseTime: params.responseTime,
        status: params.success ? 'success' : 'error',
        payload: params.request,
        response: params.response,
        error: params.error,
        idempotencyKey: params.idempotencyKey,
      });
    } catch {
      // Monitoring must never break the upload/retry flow.
    }
  }

  public async storeFailure({
    channel,
    type,
    eventId,
    version,
    idempotencyKey,
    novioCode,
    timestamp,
    notificationRequest,
    request,
    errorDetails,
    retry,
    error,
  }: {
    channel?: NotificationChannelEnum;
    type?: NotificationTypeEnum | string;
    eventId?: string;
    idempotencyKey?: string;
    novioCode?: string;
    version?: number;
    timestamp?: number;
    notificationRequest?: Record<string, unknown>;
    request?: Record<string, unknown>;
    errorDetails: string;
    retry?: RetryMetadata;
    error?: unknown;
  }): Promise<void> {
    const newEntry: NotificationAttemptEntry = {
      retryCount: retry?.retryCount ?? 0,
      nextRetryAt: DateTime.now(),
      error: {
        message: errorDetails,
        stack: error instanceof Error ? (error.stack ?? '') : String(error),
      },
    };

    const previousAttempts = (retry?.meta ?? []) as NotificationAttemptEntry[];
    const attemptedList: NotificationAttemptEntry[] = [...previousAttempts, newEntry];

    await NotificationLog.validateCreate({
      eventId,
      idempotencyKey,
      timestamp: timestamp || DateTime.now().toMillis(),
      novioCode,
      type: type || NotificationTypeEnum.EVENT,
      channel: channel,
      request: notificationRequest ?? request ?? {},
      status: NotificationStatusEnum.FAILED,
      errorDetails,
      version: version || 1,
      retryCount: retry?.retryCount ?? 0,
      nextRetryAt: retry?.nextRetryAt ? DateTime.fromMillis(retry.nextRetryAt) : DateTime.now(),
      meta: { attemptedList },
    });
  }

  public async novioLogger({
    payload,
    novioCode,
    identifier,
    timestampInMillis,
    version,
    retry,
    type,
    isFailed,
    response,
    errorMessage,
    idempotencyKey,
    channel,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    payload: any;
    novioCode?: string;
    identifier?: LoggingIdentifierEnum;
    timestampInMillis?: number;
    version?: number;
    retry?: RetryMetadata;
    idempotencyKey?: string;
    isFailed: boolean;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    response?: any;
    errorMessage?: string;
    type: NotificationTypeEnum | string;
    channel?: NotificationChannelEnum;
  }): Promise<void> {
    await NovioLoggingProducer.send({
      novioCode: novioCode || '',
      eventId: CommonHelper.uniqueString(),
      createdAt: DateTime.now().toISO(),
      logType: type || NotificationTypeEnum.EVENT,
      identifier,
      status: isFailed ? 'error' : 'success',
      errorMessage: isFailed ? errorMessage || CommonHelper.collectionToString(response?.response) : undefined,
      responseTime: response?.responseTime,
      request: payload as Record<string, unknown>,
      response: (response?.response || {}) as Record<string, unknown>,
      metadata: {
        retry,
        idempotencyKey,
        version,
        timestamp: timestampInMillis,
        channel,
      },
    });
  }
}

export default NotificationLogger;
