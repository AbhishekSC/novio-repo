import { LoggingIdentifierEnum, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import CommonHelper from '#helpers/common';
import NovioNotificationLog from '#libraries/logger/novio_logging/index';
import WhatsappOptinLog from '#models/whatsapp_optin_log';
import { WhatsappProvider } from '#libraries/whatsapp/base';
import { DateTime } from 'luxon';

export type WhatsappOptinPayload = {
  mobile: string | number;
  novioCode?: string;
  action?: 'optin' | 'optout';
};

const MONITORING_CODE = MonitoringCode.WHATSAPP_OPTIN;
const IDENTIFIER = LoggingIdentifierEnum.WHATSAPP_OPTIN_REQUEST_RESPONSE;

/**
 * Handles WhatsApp opt-in / opt-out events, routed via
 * `NotificationChannelEnum.WHATSAPP_OPTIN` on the shared
 * `novio-all-notification-topic` (see `NotificationConsumerHandler`) rather
 * than a dedicated topic. On `optin` it registers the number with the WABA
 * vendor and upserts a `tbl_whatsapp_optin_logs` row (the gate the send path
 * checks). On `optout` it flips the row off without a vendor call.
 *
 * Mirrors customer-api `WhatsappOptinQueue` — dedup is keyed on the mobile
 * number; an already-opted-in number is a no-op.
 */
export class WhatsappOptinConsumerHandler {
  private readonly provider = new WhatsappProvider();

  private readonly logger = new NovioNotificationLog();

  public async process(payload: WhatsappOptinPayload): Promise<boolean> {
    const mobile = CommonHelper.normalizeMobile(`${payload.mobile ?? ''}`);
    if (!mobile) {
      return true;
    }

    if (payload.action === 'optout') {
      await WhatsappOptinLog.updateOneBy({ mobile }, { optedIn: false, optedInAt: null });
      return true;
    }

    const existing = await WhatsappOptinLog.findOne({ mobile });
    if (existing?.optedIn) {
      return true;
    }

    const hrStart = process.hrtime.bigint();
    try {
      const { response, responseTime, isFailed } = await this.provider.optin({
        mobile,
      });

      if (isFailed) {
        await this.persist(mobile, existing?.id, {
          optedIn: false,
          error: true,
          errorAt: DateTime.now(),
          errorDetails: CommonHelper.collectionToString(response),
        });
        await this.logger.logMetric(MONITORING_CODE, payload.novioCode || '', {
          responseTime,
          success: false,
          request: { mobile },
          response: {},
          error: response as Record<string, unknown>,
        });
        return true;
      }

      await this.persist(mobile, existing?.id, {
        optedIn: true,
        optedInAt: DateTime.now(),
        response: CommonHelper.collectionToString(response),
        error: false,
        errorDetails: null,
      });
      await this.logger.logMetric(MONITORING_CODE, payload.novioCode || '', {
        responseTime,
        success: true,
        request: { mobile },
        response: { response },
        error: {},
      });
      await this.logger.novioLogger({
        payload: { mobile },
        novioCode: payload.novioCode,
        identifier: IDENTIFIER,
        isFailed: false,
        type: NotificationTypeEnum.WHATSAPP,
        response: { response, responseTime },
        channel: NotificationChannelEnum.WHATSAPP,
      });
      return true;
    } catch (error) {
      await this.persist(mobile, existing?.id, {
        optedIn: false,
        error: true,
        errorAt: DateTime.now(),
        errorDetails: CommonHelper.collectionToString(error),
      });
      await this.logger.logMetric(MONITORING_CODE, payload.novioCode || '', {
        responseTime: CommonHelper.ms(hrStart, process.hrtime.bigint()),
        success: false,
        request: { mobile },
        response: {},
        error: error as Record<string, unknown>,
      });
      return true;
    }
  }

  private async persist(mobile: string, id: string | undefined, values: Partial<WhatsappOptinLog>): Promise<void> {
    if (id) {
      await WhatsappOptinLog.updateOneBy({ mobile }, values);
      return;
    }
    await WhatsappOptinLog.create({ mobile, ...values });
  }
}
