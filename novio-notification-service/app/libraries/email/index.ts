import { LoggingIdentifierEnum, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { type EmailTemplateEnum } from '#contracts/enums/email_template';
import { type RetryMetadata } from '#types/core';
import CommonHelper from '#helpers/common';
import NovioNotificationLog from '#libraries/logger/novio_logging/index';
import EmailTemplate from '#models/email_template';
import { EmailProvider, type EmailAttachment } from './base.js';
import { emailRenderer } from './renderer.js';
import { filterAllowedRecipients } from './allow_list.js';

/**
 * Message payload for the EMAIL channel. The producer sends a template *name*
 * (resolved via `tbl_email_templates` + `resources/views/emails/`) plus
 * `params` used both to render the template and to carry optional attachments.
 */
export type EmailRequestPayload = {
  template: EmailTemplateEnum;
  email: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  params: {
    attachments?: EmailAttachment[];
    [key: string]: unknown;
  };
};

const CHANNEL = NotificationChannelEnum.EMAIL;
const TYPE = NotificationTypeEnum.EMAIL;
const IDENTIFIER = LoggingIdentifierEnum.EMAIL_REQUEST_RESPONSE;
const MONITORING_CODE = MonitoringCode.EMAIL_SEND;

type SendArgs = {
  payload: EmailRequestPayload;
  novioCode?: string;
  eventId?: string;
  idempotencyKey?: string;
  timestamp?: number;
  version?: number;
  retry?: RetryMetadata;
  notificationRequest?: Record<string, unknown>;
};

/**
 * Orchestrates an email send: template lookup + active check, Edge/MJML render,
 * allow-list filter, then the SMTP send — through the shared
 * `NovioNotificationLog` pipeline. Mirrors customer-api `EmailQueue.process()`.
 */
class EmailNotificationService {
  private readonly logger = new NovioNotificationLog();

  private readonly provider = new EmailProvider();

  public async send(args: SendArgs): Promise<void> {
    const { payload } = args;
    const request = payload as unknown as Record<string, unknown>;

    const template = await EmailTemplate.findOne({ name: payload.template });
    if (!template) {
      return this.recordFailure(args, request, 'Invalid Template');
    }
    if (!template.isActive) {
      return this.recordFailure(args, request, 'Inactive Template');
    }

    let rendered;
    try {
      rendered = await emailRenderer.render(payload.template, payload.params);
    } catch (error) {
      return this.recordFailure(args, request, CommonHelper.collectionToString(error), error);
    }

    const recipients = Array.isArray(payload.email) ? payload.email : [payload.email];
    const { allowed, blocked } = filterAllowedRecipients(recipients);
    if (allowed.length === 0) {
      return this.recordFailure(args, request, `All recipients blocked by email allow list: ${blocked.join(', ')}`);
    }

    await this.dispatch(args, request, {
      to: allowed,
      cc: payload.cc,
      bcc: payload.bcc,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      attachments: payload.params.attachments,
    });
  }

  private async dispatch(
    args: SendArgs,
    request: Record<string, unknown>,
    sendOptions: Parameters<EmailProvider['send']>[0],
  ): Promise<void> {
    const { payload, novioCode, timestamp, version, retry, idempotencyKey } = args;

    try {
      const { response, responseTime, isFailed } = await this.provider.send(sendOptions);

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

export default new EmailNotificationService();
