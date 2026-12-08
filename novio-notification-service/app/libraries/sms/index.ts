import { LoggingIdentifierEnum, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { type SmsTemplateEnum } from '#contracts/enums/sms_template';
import { type RetryMetadata } from '#types/core';
import CommonHelper from '#helpers/common';
import NovioNotificationLog from '#libraries/logger/novio_logging/index';
import SmsTemplate from '#models/sms_template';
import smsConfig, { SmsProviderEnum } from '#config/sms';
import { KaleyraSmsProvider } from './kaleyra.js';
import { Msg91SmsProvider } from './msg91.js';
import { type SmsProvider, type SmsNotificationType } from './base.js';
import { renderSmsTemplate } from './template_renderer.js';
import { isMobileAllowed } from './allow_list.js';

/**
 * Message payload for the SMS channel. The producer sends a template *name*
 * (resolved via `tbl_sms_templates` to a `dltTemplateId` + Edge body) plus
 * `params` used to render the body.
 */
export type SmsRequestPayload = {
  to: string;
  template: SmsTemplateEnum;
  type?: SmsNotificationType;
  senderId?: string;
  params: Record<string, unknown>;
};

const CHANNEL = NotificationChannelEnum.SMS;
const TYPE = NotificationTypeEnum.SMS;
const IDENTIFIER = LoggingIdentifierEnum.SMS_REQUEST_RESPONSE;
const MONITORING_CODE = MonitoringCode.SMS_SEND;

type SendArgs = {
  payload: SmsRequestPayload;
  novioCode?: string;
  eventId?: string;
  idempotencyKey?: string;
  timestamp?: number;
  version?: number;
  retry?: RetryMetadata;
  notificationRequest?: Record<string, unknown>;
};

/**
 * Orchestrates an SMS send: template lookup + active check, mobile allow-list
 * gate (hard, non-prod only), Edge render, then the provider call — through the
 * shared `NovioNotificationLog` pipeline. Mirrors customer-api
 * `SmsQueue.process()`.
 */
class SmsNotificationService {
  private readonly logger = new NovioNotificationLog();

  private provider(): SmsProvider {
    return smsConfig.provider === SmsProviderEnum.MSG91 ? new Msg91SmsProvider() : new KaleyraSmsProvider();
  }

  public async send(args: SendArgs): Promise<void> {
    const { payload } = args;
    const request = payload as unknown as Record<string, unknown>;

    const template = await SmsTemplate.findOne({ name: payload.template });
    if (!template) {
      return this.recordFailure(args, request, 'Invalid Template');
    }
    if (!template.isActive) {
      return this.recordFailure(args, request, 'Inactive Template');
    }

    if (!isMobileAllowed(payload.to)) {
      return this.recordFailure(args, request, 'Mobile not in allow list');
    }

    let text: string;
    try {
      text = await renderSmsTemplate(template.text, payload.params);
    } catch (error) {
      return this.recordFailure(args, request, CommonHelper.collectionToString(error), error);
    }

    await this.dispatch(args, request, {
      to: payload.to,
      text,
      dltTemplateId: template.dltTemplateId,
      senderId: payload.senderId,
      type: payload.type ?? 'TRANSACTION',
    });
  }

  private async dispatch(
    args: SendArgs,
    request: Record<string, unknown>,
    sendOptions: Parameters<SmsProvider['send']>[0],
  ): Promise<void> {
    const { payload, novioCode, timestamp, version, retry, idempotencyKey } = args;

    try {
      const { response, responseTime, isFailed } = await this.provider().send(sendOptions);

      if (isFailed) {
        return this.recordFailure(args, request, CommonHelper.collectionToString(response), undefined, {
          responseTime,
          response,
        });
      }

      await this.logger.logMetric(MONITORING_CODE, novioCode || '', {
        responseTime,
        success: true,
        request,
        response: { response },
        error: {},
        idempotencyKey,
      });
      await this.logger.novioLogger({
        payload,
        novioCode,
        idempotencyKey,
        identifier: IDENTIFIER,
        timestampInMillis: timestamp,
        version,
        retry,
        isFailed: false,
        type: TYPE,
        response: { response, responseTime },
        channel: CHANNEL,
      });
    } catch (error) {
      await this.recordFailure(args, request, CommonHelper.collectionToString(error), error);
    }
  }

  /** storeFailure + novioLogger + error metric — used by every terminal failure path. */
  private async recordFailure(
    args: SendArgs,
    request: Record<string, unknown>,
    errorDetails: string,
    error?: unknown,
    providerResult?: { responseTime: number; response: unknown },
  ): Promise<void> {
    const { payload, novioCode, eventId, idempotencyKey, timestamp, version, retry, notificationRequest } = args;

    await this.logger.storeFailure({
      channel: CHANNEL,
      type: TYPE,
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
    });
    await this.logger.novioLogger({
      payload,
      novioCode,
      idempotencyKey,
      identifier: IDENTIFIER,
      timestampInMillis: providerResult ? timestamp : 0,
      version,
      retry,
      isFailed: true,
      errorMessage: errorDetails,
      type: TYPE,
      channel: CHANNEL,
    });
    await this.logger.logMetric(MONITORING_CODE, novioCode || '', {
      responseTime: providerResult?.responseTime ?? 0,
      success: false,
      request,
      response: {},
      error: (providerResult?.response as Record<string, unknown>) ?? {
        message: errorDetails,
      },
      idempotencyKey,
    });
  }
}

export default new SmsNotificationService();
