import {
  UpiWebhookEventQueueEventEnum,
  UpiApiFeatureEnum,
  UpiApiSubFeatureEnum,
  CustomerUpiAccountTypeEnum,
  UpiStatusEnum,
} from '#contracts/enums/upi';
import UpiCustomerDetail from '#models/upi_customer_detail';
import type UpiTransaction from '#models/upi_transaction';
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import NovioNotificationProducer from '#producers/novio_notification_producer';
import { NotificationChannelEnum, NotificationTypeEnum } from '#contracts/enums/kafka_topic';
import {
  type CleverTapEventProfileType,
  type CleverTapEventType,
  type MixpanelEventProfileType,
  type MixpanelEventType,
} from '#types/notification';
import MonitoringService from './monitoring_service.ts';
import { MonitoringCode } from '#contracts/enums/monitoring_code';

class AnalyticsNotificationService {
  private readonly creditAccountTypes = ['SOD', 'CREDIT'];

  private timestampToString(timestamp: DateTime | null | string): string {
    const defaultTimestamp = DateTime.local().toFormat('yyyy-MM-dd HH:mm:ss');
    if (!timestamp) {
      return defaultTimestamp;
    }
    if (typeof timestamp === 'string') {
      const parsed = DateTime.fromISO(timestamp);
      return parsed.isValid ? parsed.toFormat('yyyy-MM-dd HH:mm:ss') : defaultTimestamp;
    }
    return defaultTimestamp;
  }

  private buildWebhookEvent(
    upiTransaction: UpiTransaction,
    customerDetails: UpiCustomerDetail | null,
  ): { eventName: UpiWebhookEventQueueEventEnum; payload: Record<string, unknown> } | null {
    let eventName: UpiWebhookEventQueueEventEnum | null = null;
    let payload: Record<string, unknown> = { novio_id: upiTransaction.novioCode };

    switch (true) {
      case upiTransaction.apiFeature === UpiApiFeatureEnum.DEBIT_PAYMENT &&
        upiTransaction.apiSubFeature === UpiApiSubFeatureEnum.PAYMENTS:
        eventName = UpiWebhookEventQueueEventEnum.UPI_API_PAYMENT;
        payload = {
          ...payload,
          result: upiTransaction.result,
          txn_id: upiTransaction.txnId,
          rrn: upiTransaction.rrn,
          amount: upiTransaction.amount,
          payment_type: upiTransaction.payeeMcc === '0000' ? 'P2P' : 'P2M',
          purpose_code: upiTransaction.purposeCode,
          init_mode: upiTransaction.initmode,
          payer_account_type: upiTransaction.payerAccountType,
          payer_bank_ifsc: upiTransaction.payerIfsc,
          is_novio_card_txn: upiTransaction.isNovioCardTxn,
          novio_card_issuer: upiTransaction.novioCardIssuer,
          payee_account_type: upiTransaction.payeeAccountType,
          payee_bank_ifsc: upiTransaction.payeeIfsc,
          error_message: upiTransaction.errorMessage,
          payee_code: upiTransaction.payeeMcc,
          result_code: upiTransaction.code,
          ...(upiTransaction.isFirstUpiPayment ? { first_upi_payment: true } : { is_repeated_upi_payment: true }),
          is_first_novio_card_payment: upiTransaction.isFirstNovioCreditTransaction,
          event_timestamp: upiTransaction.createdAt.toFormat('yyyy-MM-dd HH:mm:ss'),
          is_upi_lite_payment: upiTransaction.purposeCode === '44',
          upi_status: customerDetails?.upiStatus,
          is_novio_card_linked: upiTransaction.isNovioCardLinked,
        };
        break;

      case upiTransaction.apiFeature === UpiApiFeatureEnum.CREDIT_PAYMENT:
        eventName = UpiWebhookEventQueueEventEnum.UPI_API_PAYMENT_RECEIVED;
        payload = {
          ...payload,
          rrn: upiTransaction.rrn,
          amount: upiTransaction.amount,
          result: upiTransaction.result,
          txn_id: upiTransaction.txnId,
          payee_bank_ifsc: upiTransaction.payeeIfsc,
          payer_bank_ifsc: upiTransaction.payerIfsc,
          credit_timestamp: this.timestampToString(upiTransaction.timestamp),
        };
        break;

      case [UpiApiFeatureEnum.ACCOUNT_LINKED, UpiApiFeatureEnum.VPA_UPDATED].includes(upiTransaction.apiFeature):
        eventName = UpiWebhookEventQueueEventEnum.UPI_API_ACCOUNT_LINKED;
        payload = {
          ...payload,
          account_type: upiTransaction.accountType,
          bank_name: upiTransaction.bankName,
          ifsc_code: upiTransaction.bankIfsc,
          is_novio_card_linked: upiTransaction.isNovioCardLinked,
          novio_card_issuer: upiTransaction.novioCardIssuer,
          account_number: upiTransaction.accountNumber,
          is_first_account_linked: upiTransaction.isFirstAccountLinked,
          mobile_number: upiTransaction.mobile,
          link_timestamp: this.timestampToString(upiTransaction.timestamp),
          upi_status: customerDetails?.upiStatus,
        };
        break;

      case upiTransaction.apiSubFeature === UpiApiSubFeatureEnum.UPI_LITE:
        eventName = UpiWebhookEventQueueEventEnum.UPI_API_LITE_ACTION;
        payload = {
          ...payload,
          lite_subtype: upiTransaction.liteSubType,
          purpose_code: upiTransaction.purposeCode,
          ifsc_code: upiTransaction.payerIfsc,
          amount: upiTransaction.amount,
          result: upiTransaction.result,
          result_code: upiTransaction.code,
          error_message: upiTransaction.errorMessage,
          rrn: upiTransaction.rrn,
          txn_id: upiTransaction.txnId,
          ...(upiTransaction.payeeMcc ? { payee_code: upiTransaction.payeeMcc } : {}),
          ...(upiTransaction.payeeAccountType ? { payee_account_type: upiTransaction.payeeAccountType } : {}),
          ...(upiTransaction.payeeIfsc ? { payee_bank_ifsc: upiTransaction.payeeIfsc } : {}),
          timestamp: this.timestampToString(upiTransaction.timestamp),
          upi_status: customerDetails?.upiStatus,
          is_novio_card_linked: upiTransaction.isNovioCardLinked,
        };
        break;

      case [UpiApiFeatureEnum.COLLECT_REQUEST, UpiApiFeatureEnum.COLLECT_PAYMENT].includes(upiTransaction.apiFeature):
        eventName = UpiWebhookEventQueueEventEnum.UPI_API_COLLECT;
        payload = {
          ...payload,
          collect_status: upiTransaction.collectStatus,
          txn_id: upiTransaction.txnId,
          rrn: upiTransaction.rrn,
          amount: upiTransaction.amount,
          collect_by_vpa: upiTransaction.payeeVpa,
          payer_vpa: upiTransaction.payerVpa,
          expiry_time: upiTransaction.expiryTime,
          result_code: upiTransaction.code,
          event_timestamp: this.timestampToString(upiTransaction.timestamp),
          upi_status: customerDetails?.upiStatus,
          is_novio_card_linked: upiTransaction.isNovioCardLinked,
        };
        break;
      default:
        return null;
    }

    return { eventName, payload };
  }

  private buildProfileData(
    upiTransaction: UpiTransaction,
    customerDetails: UpiCustomerDetail | null,
    vpaTypePayload: Record<string, boolean>,
  ): Record<string, unknown> {
    return {
      upi_status: customerDetails?.upiStatus,
      ...(upiTransaction.isNovioCardTxn ? { novio_card_status: 'TRANSACTED' } : {}),
      ...(upiTransaction.isNovioCardLinked ? { novio_card_status: 'ADDED' } : {}),
      ...vpaTypePayload,
    };
  }

  private resolveVpaTypePayload(
    eventName: UpiWebhookEventQueueEventEnum,
    accountType?: string | null,
  ): Record<string, boolean> {
    if (eventName !== UpiWebhookEventQueueEventEnum.UPI_API_ACCOUNT_LINKED) {
      return {};
    }
    const upiAccountType = this.resolveVpaType(accountType);
    if (upiAccountType === CustomerUpiAccountTypeEnum.CREDIT) {
      return { upi_credit_account_vpa: true };
    }
    if (upiAccountType === CustomerUpiAccountTypeEnum.BANK_ACCOUNT) {
      return { upi_bank_account_vpa: true };
    }
    return {};
  }

  public resolveVpaType(accountType?: string | null): CustomerUpiAccountTypeEnum | null {
    const normalized = accountType?.toUpperCase().trim();
    if (!normalized) {
      return null;
    }
    return this.creditAccountTypes.includes(normalized)
      ? CustomerUpiAccountTypeEnum.CREDIT
      : CustomerUpiAccountTypeEnum.BANK_ACCOUNT;
  }

  private async sendCustomerUpiRegisterEvent(novioCode: string): Promise<void> {
    const customerDetail = await UpiCustomerDetail.findOne({ novioCode });
    const eventName = UpiWebhookEventQueueEventEnum.CUSTOMER_UPI_REGISTERED;
    const upiStatus = customerDetail?.upiStatus ?? UpiStatusEnum.REGISTERED;
    const mixpanelEventPayload: MixpanelEventType = {
      event: eventName,
      properties: {
        time: Math.floor(DateTime.now().toMillis() / 1000),
        $insert_id: randomUUID(),
        distinct_id: novioCode,
        upi_status: upiStatus,
        is_upi_active: true,
      },
    };

    const clevertTapEventPayload: CleverTapEventType = {
      type: NotificationTypeEnum.EVENT,
      eventName,
      identity: novioCode,
      timestamp: DateTime.now().toMillis(),
      eventData: {
        upi_status: upiStatus,
        is_upi_active: true,
      },
    };

    const mixpanelProfilePayload: MixpanelEventProfileType = {
      distinctId: novioCode,
      profileData: {
        upi_status: upiStatus,
        is_upi_active: true,
      },
    };

    const clevertTapProfilePayload: CleverTapEventProfileType = {
      identity: novioCode,
      type: NotificationTypeEnum.PROFILE,
      timestamp: DateTime.now().toMillis(),
      profileData: {
        upi_status: upiStatus,
        is_upi_active: true,
      },
    };

    await Promise.all([
      NovioNotificationProducer.send({
        eventId: randomUUID(),
        idempotencyKey: randomUUID(),
        novioCode: novioCode,
        channel: NotificationChannelEnum.CLEVER_TAP,
        notificationCode: eventName,
        timestamp: Date.now(),
        version: 1,
        payload: {
          profilePayload: clevertTapProfilePayload,
          eventPayload: clevertTapEventPayload,
        },
      }),
      NovioNotificationProducer.send({
        eventId: randomUUID(),
        idempotencyKey: randomUUID(),
        novioCode: novioCode,
        channel: NotificationChannelEnum.MIX_PANEL,
        notificationCode: eventName,
        timestamp: Date.now(),
        version: 1,
        payload: {
          profilePayload: mixpanelProfilePayload,
          eventPayload: mixpanelEventPayload,
        },
      }),
    ]);
  }

  public async sendNotification(upiTransaction: UpiTransaction): Promise<void> {
    try {
      const customerDetails = await UpiCustomerDetail.findOne({
        novioCode: upiTransaction.novioCode,
      });

      if ([UpiApiFeatureEnum.ACCOUNT_LINKED, UpiApiFeatureEnum.VPA_UPDATED].includes(upiTransaction.apiFeature)) {
        await this.sendCustomerUpiRegisterEvent(upiTransaction.novioCode);
      }
      const matched = this.buildWebhookEvent(upiTransaction, customerDetails);
      if (!matched) {
        MonitoringService.logMetric({
          code: MonitoringCode.NOTIFICATION_SERVICE_ANALYTICS_NOTIFICATION,
          status: 'error',
          novioCode: upiTransaction.novioCode,
          payload: {
            transactionId: upiTransaction.transactionId,
            apiFeature: upiTransaction.apiFeature,
            apiSubFeature: upiTransaction.apiSubFeature,
            accountType: upiTransaction.accountType,
            urlType: upiTransaction.urlType,
          },
          error: {
            message: 'No matching event found for UPI transaction',
          },
        });

        return;
      }

      const { eventName, payload: webhookEventPayload } = matched;
      const vpaTypePayload = this.resolveVpaTypePayload(eventName, upiTransaction.accountType);
      const profileData = this.buildProfileData(upiTransaction, customerDetails, vpaTypePayload);

      const mixpanelEventPayload: MixpanelEventType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: upiTransaction.novioCode,
          ...webhookEventPayload,
        },
      };

      const clevertTapEventPayload: CleverTapEventType = {
        type: NotificationTypeEnum.EVENT,
        eventName,
        identity: upiTransaction.novioCode,
        timestamp: DateTime.now().toMillis(),
        eventData: { ...webhookEventPayload },
      };

      const mixpanelProfilePayload: MixpanelEventProfileType = {
        distinctId: upiTransaction.novioCode,
        profileData,
      };

      const clevertTapProfilePayload: CleverTapEventProfileType = {
        identity: upiTransaction.novioCode,
        type: NotificationTypeEnum.PROFILE,
        timestamp: DateTime.now().toMillis(),
        profileData,
      };

      await Promise.all([
        NovioNotificationProducer.send({
          eventId: randomUUID(),
          idempotencyKey: randomUUID(),
          novioCode: upiTransaction.novioCode,
          channel: NotificationChannelEnum.CLEVER_TAP,
          notificationCode: eventName,
          timestamp: Date.now(),
          version: 1,
          payload: {
            profilePayload: clevertTapProfilePayload,
            eventPayload: clevertTapEventPayload,
          },
        }),
        NovioNotificationProducer.send({
          eventId: randomUUID(),
          idempotencyKey: randomUUID(),
          novioCode: upiTransaction.novioCode,
          channel: NotificationChannelEnum.MIX_PANEL,
          notificationCode: eventName,
          timestamp: Date.now(),
          version: 1,
          payload: {
            profilePayload: mixpanelProfilePayload,
            eventPayload: mixpanelEventPayload,
          },
        }),
      ]);
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.NOTIFICATION_SERVICE_ANALYTICS_NOTIFICATION,
        status: 'error',
        novioCode: upiTransaction.novioCode,
        payload: {
          transactionId: upiTransaction.transactionId,
          apiFeature: upiTransaction.apiFeature,
          apiSubFeature: upiTransaction.apiSubFeature,
          accountType: upiTransaction.accountType,
          urlType: upiTransaction.urlType,
        },
        error: error instanceof Error ? { message: error.message, stack: error.stack } : { message: String(error) },
      });
    }
  }
}

export default new AnalyticsNotificationService();
