import { LoggingIdentifierEnum, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { DateTime } from 'luxon';
import { type ApiResponseData } from './base.js';
import { CleverTapApiResponseStatusEnum, type NotificationTypeEnum } from './contracts/enum/index.js';
import { type MonitoringCode } from '#contracts/enums/monitoring_code';
import type NovioNotificationLog from '../logger/novio_logging/index.ts';
import CommonHelper from '#helpers/common';
import { type RetryMetadata } from '#types/core';

type UploadResult<R extends Record<string, unknown>> = ApiResponseData<R>;

export type UploadArgs<T> = {
  payload: T;
  novioCode?: string;
  eventId?: string;
  idempotencyKey?: string;
  timestamp?: number;
  version?: number;
  retry?: RetryMetadata;
  notificationRequest?: Record<string, unknown>;
};

const CHANNEL = NotificationChannelEnum.CLEVER_TAP;

/**
 * Any concrete uploader (event, profile, ...) must expose this contract.
 * This is the interface `CleverTapEventService` programs against — it never
 * knows whether it's talking to an EventUploader or ProfileUploader.
 */
export interface InotificationUploader {
  readonly type: NotificationTypeEnum;
  upload(args: UploadArgs<Record<string, unknown>>): Promise<void>;
}

/**
 * Abstract base class holding the template-method logic shared by every
 * notification kind. Subclasses only supply the parts that differ:
 * `type`, `monitoringCode`, and how to construct/call the underlying
 * CleverTap service.
 *
 * `upload()` and `retry()` used to each inline their own "call the service,
 * work out isFailed, log the metric" block. That block is now a single
 * private helper (`invoke`), and the "log the metric" half is its own
 * helper (`recordMetric`) — both methods just call into them, so the
 * call/isFailed/log logic exists exactly once in the class.
 */
export abstract class NotificationUploader<
  T extends { timestamp?: number },
  R extends Record<string, unknown> = Record<string, unknown>,
> implements InotificationUploader {
  public abstract readonly type: NotificationTypeEnum;

  protected abstract readonly monitoringCode: MonitoringCode;

  constructor(protected readonly logger: NovioNotificationLog) {}

  /** Factory method — subclasses decide which underlying service to build. */
  protected abstract createService(): {
    call: (data: Partial<T>) => Promise<UploadResult<R>>;
  };

  /**
   * Calls the underlying CleverTap service and works out whether the API
   * reported failure. Shared by both `upload()` and `retry()`.
   */
  private async invoke(data: Partial<T>): Promise<{ response: UploadResult<R>; isFailed: boolean }> {
    const service = this.createService();
    const response = await service.call(data);
    const isFailed =
      (response?.response as { status?: CleverTapApiResponseStatusEnum })?.status ===
      CleverTapApiResponseStatusEnum.FAIL;

    return { response, isFailed };
  }

  /**
   * Reports a completed (successful or API-failed) attempt to monitoring.
   * Shared by both `upload()` and `retry()`.
   */
  private async recordMetric(
    novioCode: string | undefined,
    idempotencyKey: string | undefined,
    request: Record<string, unknown>,
    response: UploadResult<R>,
    isFailed: boolean,
  ): Promise<void> {
    await this.logger.logMetric(this.monitoringCode, novioCode || '', {
      responseTime: response.responseTime,
      success: !isFailed,
      request,
      response: (response.response || {}) as Record<string, unknown>,
      error: isFailed ? (response.response as Record<string, unknown>) : {},
      idempotencyKey,
    });
  }

  public async upload({
    payload,
    novioCode,
    eventId,
    idempotencyKey,
    timestamp,
    version,
    retry,
    notificationRequest,
  }: UploadArgs<T>): Promise<void> {
    const timestampInMillis = timestamp || payload.timestamp || DateTime.now().toMillis();

    try {
      const requestData: T = {
        ...payload,
        timestamp: timestampInMillis / 1000,
      };
      const { response, isFailed } = await this.invoke(requestData);
      if (isFailed) {
        await this.logger.storeFailure({
          channel: CHANNEL,
          type: this.type,
          eventId,
          version,
          idempotencyKey,
          novioCode,
          timestamp: timestampInMillis,
          notificationRequest,
          request: payload as Record<string, unknown>,
          errorDetails: CommonHelper.collectionToString(response.response),
          retry,
        });
      }

      await this.logger.novioLogger({
        payload,
        novioCode,
        identifier: LoggingIdentifierEnum.CLEVER_TAP_REQUEST_RESPONSE,
        timestampInMillis,
        idempotencyKey,
        version,
        retry,
        isFailed,
        response,
        type: this.type,
        channel: CHANNEL,
      });

      await this.recordMetric(novioCode, idempotencyKey, payload as Record<string, unknown>, response, isFailed);
    } catch (error) {
      await this.logger.storeFailure({
        channel: CHANNEL,
        type: this.type,
        eventId,
        version,
        idempotencyKey,
        novioCode,
        timestamp: timestampInMillis,
        notificationRequest,
        request: payload as Record<string, unknown>,
        errorDetails: CommonHelper.collectionToString(error),
        error,
        retry,
      });

      await this.logger.novioLogger({
        payload,
        novioCode,
        identifier: LoggingIdentifierEnum.CLEVER_TAP_REQUEST_RESPONSE,
        timestampInMillis,
        version,
        idempotencyKey,
        retry,
        isFailed: true,
        errorMessage: CommonHelper.collectionToString(error),
        type: this.type,
        channel: CHANNEL,
      });

      await this.logger.logMetric(this.monitoringCode, novioCode || '', {
        responseTime: 0,
        success: false,
        request: payload as Record<string, unknown>,
        response: {},
        error: error as Record<string, unknown>,
        idempotencyKey,
      });
    }
  }
}
