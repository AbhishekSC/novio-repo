import { LoggingIdentifierEnum, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { type WhatsappTemplateEnum } from '#contracts/enums/whatsapp_template';
import { type RetryMetadata } from '#types/core';
import CommonHelper from '#helpers/common';
import NovioNotificationLog from '#libraries/logger/novio_logging/index';
import WhatsappTemplate from '#models/whatsapp_template';
import WhatsappOptinLog from '#models/whatsapp_optin_log';
import { WhatsappProvider } from './base.js';
import { renderWhatsappTemplate } from './template_renderer.js';

/**
 * Message payload for the WhatsApp channel. The producer sends a template
 * *name* (resolved to the provider `templateId` via `tbl_whatsapp_templates`)
 * plus `params` — `params.parameterValues` goes to the vendor, and the whole
 * `params` object renders `template.text` for the audit log.
 */
export type WhatsappRequestPayload = {
  to: string;
  template: WhatsappTemplateEnum;
  languageCode?: string;
  params: {
    parameterValues: Record<string, string> | string[];
    [key: string]: unknown;
  };
};

const CHANNEL = NotificationChannelEnum.WHATSAPP;
const TYPE = NotificationTypeEnum.WHATSAPP;
const IDENTIFIER = LoggingIdentifierEnum.WHATSAPP_REQUEST_RESPONSE;
const MONITORING_CODE = MonitoringCode.WHATSAPP_SEND;

type SendArgs = {
  payload: WhatsappRequestPayload;
  novioCode?: string;
  eventId?: string;
  idempotencyKey?: string;
  timestamp?: number;
  version?: number;
  retry?: RetryMetadata;
  notificationRequest?: Record<string, unknown>;
};

/**
 * Orchestrates a WhatsApp send: template lookup + active check, opt-in gate,
 * Edge render of the audit body, then the provider call — through the shared
 * `NovioNotificationLog` pipeline.
 *
 * Mirrors customer-api `WhatsappQueue.process()` guard sequence, adapted to
 * this service's logging (no per-channel `whatsapp_logs` table).
 */
class WhatsappNotificationService {
  private readonly logger = new NovioNotificationLog();

  private readonly provider = new WhatsappProvider();

  public async send(args: SendArgs): Promise<void> {
    const { payload } = args;
    const request = payload as unknown as Record<string, unknown>;

    const template = await WhatsappTemplate.findOne({ name: payload.template });
    if (!template) {
      return this.recordFailure(args, request, 'Invalid Template');
    }
    if (!template.isActive) {
      return this.recordFailure(args, request, 'Inactive Template');
    }

    const optin = await WhatsappOptinLog.findOne({
      mobile: CommonHelper.normalizeMobile(payload.to),
    });
    if (!optin?.optedIn) {
      return this.recordFailure(args, request, 'Mobile Not in Optin');
    }

    let renderedText = '';
    try {
      renderedText = await renderWhatsappTemplate(template.text, payload.params);
    } catch (error) {
      return this.recordFailure(args, request, CommonHelper.collectionToString(error), error);
    }

    await this.dispatch(args, request, template.templateId || template.name, renderedText);
  }

  private async dispatch(
    args: SendArgs,
    request: Record<string, unknown>,
    templateId: string,
    renderedText: string,
  ): Promise<void> {
    const { payload, novioCode, timestamp, version, retry, idempotencyKey } = args;

    try {
      const { response, responseTime, isFailed } = await this.provider.send({
        to: payload.to,
        templateId,
        languageCode: payload.languageCode,
        parameterValues: payload.params.parameterValues,
      });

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
        response: { response, renderedText },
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
        response: { response: { response, renderedText }, responseTime },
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

export default new WhatsappNotificationService();
