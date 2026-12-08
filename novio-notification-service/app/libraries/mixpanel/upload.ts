import { LoggingIdentifierEnum, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { DateTime } from 'luxon';
import { type ApiResponseData } from './base.js';
import { type MonitoringCode } from '#contracts/enums/monitoring_code';
import { type NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import CommonHelper from '#helpers/common';
import { type RetryMetadata } from '#types/core';
import type NovioNotificationLog from '#libraries/logger/novio_logging/index';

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

const CHANNEL = NotificationChannelEnum.MIX_PANEL;

export interface InotificationUploader {
  readonly type: NotificationTypeEnum;
  upload(args: UploadArgs<Record<string, unknown>>): Promise<void>;
}

export abstract class NotificationUploader<
  T extends Record<string, unknown>,
  R extends Record<string, unknown> = Record<string, unknown>,
> implements InotificationUploader {
  public abstract readonly type: NotificationTypeEnum;

  protected abstract readonly monitoringCode: MonitoringCode;

  constructor(protected readonly logger: NovioNotificationLog) {}

  protected abstract createService(): {
    call: (data: Partial<T>) => Promise<UploadResult<R>>;
  };

  protected isFailedResponse(_response: UploadResult<R>): boolean {
    return false;
  }

  private async invoke(data: Partial<T>): Promise<{ response: UploadResult<R>; isFailed: boolean }> {
    const service = this.createService();
    const response = await service.call(data);
    const isFailed = this.isFailedResponse(response);

    return { response, isFailed };
  }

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
    const timestampInMillis = timestamp || DateTime.now().toMillis();

    try {
      const requestData: T = payload;
      const { response, isFailed } = await this.invoke(requestData);
      await this.logger.novioLogger({
        payload,
        novioCode,
        identifier: LoggingIdentifierEnum.MIXPANEL_REQUEST_RESPONSE,
        timestampInMillis,
        version,
        retry,
        isFailed,
        idempotencyKey,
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
        retry,
        error,
      });

      await this.logger.novioLogger({
        payload,
        novioCode,
        identifier: LoggingIdentifierEnum.MIXPANEL_REQUEST_RESPONSE,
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
