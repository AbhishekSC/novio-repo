import { notificationTemplates } from '#helpers/templates/notificaiton_template';
import type UpiTransaction from '#models/upi_transaction';
import UpiCustomerDetail from '#models/upi_customer_detail';
import {
  UpiUrlTypeEnum,
  UpiWebhookLogApiTypeEnum,
  UpiWebhookLogTransactionTypeEnum,
  UpiNotificationTemplateEnum,
  UpiNotificationModeEnum,
  UpiNotificationPriorityEnum,
  UpiWebhookLogStatusEnum,
} from '#contracts/enums/upi';

import edge from 'edge.js';
import NovioLoggingProducer from '#producers/novio_logging_producer';
import NovioNotificationProducer from '#producers/novio_notification_producer';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { randomUUID } from 'node:crypto';
import { LoggingIdentifierEnum, LoggingLogTypeEnum } from '#contracts/enums/core';

interface NotificationRule {
  name: string;
  canHandle: (tx: UpiTransaction) => boolean;
  buildPayload: (tx: UpiTransaction) => NotificationPayload;
}

interface NotificationPayload {
  template: UpiNotificationTemplateEnum;
  params: Record<string, unknown>;
}

export interface NotificationData {
  notification: {
    title: string;
    body: string;
    imageUrl?: string;
  };
  android: {
    notification: {
      channelId?: string;
    };
    priority: UpiNotificationPriorityEnum;
  };
  apns: {
    headers: {
      'apns-priority': '5' | '10';
    };
  };
  data: Record<string, string | undefined>;
}

class FirebaseNotificationService {
  private static readonly registeredTemplates = new Set<string>();

  private readonly collectRequestExcludedApis: UpiWebhookLogApiTypeEnum[] = [
    UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
    UpiWebhookLogApiTypeEnum.RESP_PAY,
  ];

  private readonly mandateResponseTransactionTypes: UpiWebhookLogTransactionTypeEnum[] = [
    UpiWebhookLogTransactionTypeEnum.CREATE,
    UpiWebhookLogTransactionTypeEnum.UPDATE,
    UpiWebhookLogTransactionTypeEnum.REVOKE,
    UpiWebhookLogTransactionTypeEnum.PAUSE,
    UpiWebhookLogTransactionTypeEnum.UNPAUSE,
  ];

  private readonly UpiLitePurposeCodes = ['41', '42', '71', '82'];

  private readonly autopayFailureExcludedPurposeCodes = ['14', '41', '42', '71', '82'];

  private readonly defaultParams = {
    screen: 'OLIVE_INITIALIZATION_SCREEN',
  };

  private readonly notificationRules: NotificationRule[] = [
    {
      name: 'CollectRequest',
      canHandle: (tx) => this.isCollectRequest(tx),
      buildPayload: (tx) => this.collectRequestPayload(tx),
    },
    {
      name: 'RecurringAutopayRequest',
      canHandle: (tx) => this.isRecurringAutopayRequest(tx),
      buildPayload: (tx) => this.recurringAutopayRequestPayload(tx),
    },
    {
      name: 'OneTimeAutopayRequest',
      canHandle: (tx) => this.isOneTimeAutopayRequest(tx),
      buildPayload: (tx) => this.oneTimeAutopayRequestPayload(tx),
    },
    {
      name: 'AutopayCreateRequest',
      canHandle: (tx) => this.isAutopayCreateRequest(tx),
      buildPayload: (tx) => this.autopayCreateRequestPayload(tx),
    },
    {
      name: 'AutopayUpdateRequest',
      canHandle: (tx) => this.isAutopayUpdateRequest(tx),
      buildPayload: (tx) => this.autopayUpdateRequestPayload(tx),
    },
    {
      name: 'MandateRevoked',
      canHandle: (tx) => this.isMandateRevoked(tx),
      buildPayload: (tx) => this.mandateRevokedPayload(tx),
    },
    {
      name: 'MandateCreateConfirmed',
      canHandle: (tx) => this.isMandateCreateConfirmed(tx),
      buildPayload: (tx) => this.mandateRevokedPayload(tx),
    },
    {
      name: 'AutopayExecutedSuccess',
      canHandle: (tx) => this.isAutopayExecutedSuccess(tx),
      buildPayload: (tx) => this.autopayExecutedSuccessPayload(tx),
    },
    {
      name: 'AutopayExecutedOneTime',
      canHandle: (tx) => this.isAutopayExecutedOneTime(tx),
      buildPayload: (tx) => this.autopayExecutedOneTimePayload(tx),
    },
    {
      name: 'AutopayExecutedFailure',
      canHandle: (tx) => this.isAutopayExecutedFailure(tx),
      buildPayload: (tx) => this.autopayExecutedFailurePayload(tx),
    },
    {
      name: 'ComplaintResolved',
      canHandle: (tx) => this.isComplaintResolved(tx),
      buildPayload: (tx) => this.complaintResolvedPayload(tx),
    },
    {
      name: 'PreDebitMandateReminder',
      canHandle: (tx) => this.isPreDebitMandateReminder(tx),
      buildPayload: (tx) => this.preDebitMandateReminderPayload(tx),
    },
    {
      name: 'UpiLitePaymentConfirmation',
      canHandle: (tx) => this.isUpiLitePaymentConfirmation(tx),
      buildPayload: (tx) => this.upiLitePaymentConfirmationPayload(tx),
    },
  ];

  public async notify(notificationPayload: {
    channelId: string;
    novioCode: string;
    template: UpiNotificationTemplateEnum;
    params: {
      [key: string]: unknown;
      screen?: string;
      mode?: UpiNotificationModeEnum;
      priority?: UpiNotificationPriorityEnum;
      channelId?: string;
    };
  }): Promise<void> {
    try {
      const template = notificationTemplates.find((t) => t.name === notificationPayload.template);
      if (!template) {
        throw new Error(`Notification template not found for name: ${notificationPayload.template}`);
      }

      const titleKey = `_NTT_${template.name}`;
      const bodyKey = `_NTB_${template.name}`;

      if (!FirebaseNotificationService.registeredTemplates.has(titleKey)) {
        edge.registerTemplate(titleKey, { template: template.title });
        FirebaseNotificationService.registeredTemplates.add(titleKey);
      }

      if (!FirebaseNotificationService.registeredTemplates.has(bodyKey)) {
        edge.registerTemplate(bodyKey, { template: template.body });
        FirebaseNotificationService.registeredTemplates.add(bodyKey);
      }

      const notificationTitle = await edge.render(titleKey, notificationPayload.params);
      const notificationBody = await edge.render(bodyKey, notificationPayload.params);

      const data = {
        channel_id: notificationPayload.channelId,
        screen: notificationPayload.params?.screen,
        mode: notificationPayload.params?.mode,
      };

      const notificationData: NotificationData = {
        notification: {
          title: notificationTitle,
          body: notificationBody,
        },
        android: {
          notification: {
            channelId: notificationPayload.params?.channelId,
          },
          priority: notificationPayload.params?.priority || UpiNotificationPriorityEnum.NORMAL,
        },
        apns: {
          headers: {
            'apns-priority': notificationPayload.params?.priority === UpiNotificationPriorityEnum.HIGH ? '10' : '5',
          },
        },
        data,
      };

      await NovioNotificationProducer.send({
        eventId: randomUUID(),
        idempotencyKey: randomUUID(),
        channel: NotificationChannelEnum.FIREBASE,
        notificationCode: notificationPayload.template,
        timestamp: Date.now(),
        version: 1,
        novioCode: notificationPayload.novioCode,
        payload: notificationData,
      });
    } catch (error) {
      await NovioLoggingProducer.send({
        eventId: randomUUID(),
        createdAt: Date.now().toString(),
        logType: LoggingLogTypeEnum.DEBUGGING,
        novioCode: notificationPayload.novioCode,
        identifier: LoggingIdentifierEnum.UPI_QUEUE_PROCESSING,
        status: 'error',
        errorMessage: (error as Error)?.message || 'Unknown error',
        responseTime: 0,
        response: {},
        metadata: {
          channel: NotificationChannelEnum.FIREBASE,
        },
      });
    }
  }

  public async sendNotification(upiTransaction: UpiTransaction): Promise<void> {
    try {
      const upiCustomerDetail = await UpiCustomerDetail.findOne({
        novioCode: upiTransaction.novioCode,
      });
      if (!upiCustomerDetail) {
        throw new Error(`Customer details not found for novioCode: ${upiTransaction.novioCode}`);
      }
      const rule = this.notificationRules.find((r) => r.canHandle(upiTransaction));
      if (!rule) {
        return;
      }
      const payload = rule.buildPayload(upiTransaction);

      await this.notify({
        channelId: 'high_importance_channel',
        novioCode: upiTransaction.novioCode,
        template: payload.template,
        params: payload.params,
      });
    } catch (error) {
      await NovioLoggingProducer.send({
        eventId: randomUUID(),
        createdAt: Date.now().toString(),
        logType: LoggingLogTypeEnum.DEBUGGING,
        novioCode: upiTransaction.novioCode,
        identifier: LoggingIdentifierEnum.UPI_QUEUE_PROCESSING,
        status: 'error',
        errorMessage: (error as Error)?.message || 'Unknown error',
        responseTime: 0,
        response: {},
        metadata: {
          channel: NotificationChannelEnum.FIREBASE,
        },
      });
    }
  }

  // ── Conditions: one clearly-named method per rule ───────────────────

  private isCollectRequest(tx: UpiTransaction): boolean {
    const isCollectFlow = tx.tranType === UpiWebhookLogTransactionTypeEnum.COLLECT;
    const isAllowedApi = !this.collectRequestExcludedApis.includes(tx.api?.toLowerCase() as UpiWebhookLogApiTypeEnum);
    const isCollectUrl = tx.urlType === UpiUrlTypeEnum.COLLECT;
    return isCollectFlow && isAllowedApi && isCollectUrl;
  }

  private isRecurringAutopayRequest(tx: UpiTransaction): boolean {
    const isConfirmationApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION;
    const isCollectFlow = tx.tranType === UpiWebhookLogTransactionTypeEnum.COLLECT;
    const isPaymentConfirmationUrl = tx.urlType === UpiUrlTypeEnum.PAYMENT_CONFIRMATION;
    const isRecurringPurpose = tx.purposeCode === '14';
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    return isCollectFlow && isConfirmationApi && isPaymentConfirmationUrl && isRecurringPurpose && isSuccessful;
  }

  private isOneTimeAutopayRequest(tx: UpiTransaction): boolean {
    const isConfirmationApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION;
    const isCollectFlow = tx.tranType === UpiWebhookLogTransactionTypeEnum.COLLECT;
    const isPaymentConfirmationUrl = tx.urlType === UpiUrlTypeEnum.PAYMENT_CONFIRMATION;
    const isNotRecurringPurpose = tx.purposeCode !== '14';
    const isAutopayInitMode = tx.initmode === '11';
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    return (
      isConfirmationApi &&
      isCollectFlow &&
      isPaymentConfirmationUrl &&
      isNotRecurringPurpose &&
      isAutopayInitMode &&
      isSuccessful
    );
  }

  private isAutopayCreateRequest(tx: UpiTransaction): boolean {
    const isMandateAuthApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE;
    const isCreateAction = tx.tranType === UpiWebhookLogTransactionTypeEnum.CREATE;
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    return isMandateAuthApi && isCreateAction && isSuccessful;
  }

  private isAutopayUpdateRequest(tx: UpiTransaction): boolean {
    const isMandateAuthApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE;
    const isUpdateAction = tx.tranType === UpiWebhookLogTransactionTypeEnum.UPDATE;
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    return isMandateAuthApi && isUpdateAction && isSuccessful;
  }

  private isMandateRevoked(tx: UpiTransaction): boolean {
    const isMandateResponseApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.RESP_MANDATE;
    const isRevocableType = this.mandateResponseTransactionTypes.includes(
      tx.tranType as UpiWebhookLogTransactionTypeEnum,
    );
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    return isMandateResponseApi && isRevocableType && isSuccessful;
  }

  private isMandateCreateConfirmed(tx: UpiTransaction): boolean {
    const isMandateConfirmationApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.REQ_MANDATE_CONFIRMATION;
    const isCreateFlow = tx.tranType === UpiWebhookLogTransactionTypeEnum.CREATE;
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    return isMandateConfirmationApi && isCreateFlow && isSuccessful;
  }

  private isAutopayExecutedSuccess(tx: UpiTransaction): boolean {
    const isPayResponseApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.RESP_PAY;
    const isPaymentFlow = tx.tranType === UpiWebhookLogTransactionTypeEnum.PAYMENT;
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    const isRecurringPurpose = tx.purposeCode === '14';
    return isPayResponseApi && isPaymentFlow && isSuccessful && isRecurringPurpose;
  }

  private isAutopayExecutedOneTime(tx: UpiTransaction): boolean {
    const isPayResponseApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.RESP_PAY;
    const isPaymentFlow = tx.tranType === UpiWebhookLogTransactionTypeEnum.PAYMENT;
    const isNotRecurringPurpose = tx.purposeCode !== '14';
    const isAutopayInitMode = tx.initmode === '11';
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    return isPayResponseApi && isPaymentFlow && isNotRecurringPurpose && isAutopayInitMode && isSuccessful;
  }

  private isAutopayExecutedFailure(tx: UpiTransaction): boolean {
    const isPayResponseApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.RESP_PAY;
    const isPaymentFlow = tx.tranType === UpiWebhookLogTransactionTypeEnum.PAYMENT;
    if (!isPayResponseApi || !isPaymentFlow) {
      return false;
    }

    const isPendingAutopayFailure =
      tx.result === UpiWebhookLogStatusEnum.PENDING &&
      !this.autopayFailureExcludedPurposeCodes.includes(tx.purposeCode) &&
      tx.initmode === '11';

    const isRecurringHardFailure = tx.result === UpiWebhookLogStatusEnum.FAILURE && tx.purposeCode === '14';

    return isPendingAutopayFailure || isRecurringHardFailure;
  }

  private isComplaintResolved(tx: UpiTransaction): boolean {
    const isComplaintResponseApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.RESP_COMPLAINT;
    const isComplaintEligibleType = [
      UpiWebhookLogTransactionTypeEnum.COLLECT,
      UpiWebhookLogTransactionTypeEnum.PAYMENT,
    ].includes(tx.tranType as UpiWebhookLogTransactionTypeEnum);
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    return isComplaintResponseApi && isComplaintEligibleType && isSuccessful;
  }

  private isPreDebitMandateReminder(tx: UpiTransaction): boolean {
    const isMandateAuthCustomerApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE_CUSTOMER;
    const isCollectFlow = tx.tranType === UpiWebhookLogTransactionTypeEnum.COLLECT;
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    return isMandateAuthCustomerApi && isCollectFlow && isSuccessful;
  }

  private isUpiLitePaymentConfirmation(tx: UpiTransaction): boolean {
    const isPayResponseApi = tx.api?.toLowerCase() === UpiWebhookLogApiTypeEnum.RESP_PAY;
    const isPaymentFlow = tx.tranType === UpiWebhookLogTransactionTypeEnum.PAYMENT;
    const isSuccessful = tx.result === UpiWebhookLogStatusEnum.SUCCESS;
    const isLitePurpose = this.UpiLitePurposeCodes.includes(tx.purposeCode);
    return isPayResponseApi && isPaymentFlow && isSuccessful && isLitePurpose;
  }

  // ── Payload builders: one clearly-named method per rule ─────────────

  private collectRequestPayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_COLLECT_REQUEST_TEMPLATE,
      params: {
        ...this.defaultParams,
        mode: tx.seqNum === '1' ? UpiNotificationModeEnum.MANDATES : UpiNotificationModeEnum.COLLECT,
        recipientDetails: tx.payeeName,
        amount: tx.amount,
        priority: UpiNotificationPriorityEnum.HIGH,
      },
    };
  }

  private recurringAutopayRequestPayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_RECURRING_AUTOPAY_REQUEST_TEMPLATE,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.MANDATES,
        recipientDetails: tx.payerName,
        priority: UpiNotificationPriorityEnum.HIGH,
      },
    };
  }

  private oneTimeAutopayRequestPayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_ONETIME_AUTOPAY_REQUEST_TEMPLATE,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.MANDATES,
        recipientDetails: tx.payerName,
        priority: UpiNotificationPriorityEnum.HIGH,
      },
    };
  }

  private autopayCreateRequestPayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_REQUEST_TEMPLATE,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.MANDATES,
        recipientDetails: tx.payeeName,
        priority: UpiNotificationPriorityEnum.NORMAL,
      },
    };
  }

  private autopayUpdateRequestPayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_UPDATE_REQUEST_TEMPLATE,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.MANDATES,
        recipientDetails: tx.payeeName,
        priority: UpiNotificationPriorityEnum.NORMAL,
      },
    };
  }

  private mandateRevokedPayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_REVOKE_REQUEST_TEMPLATE,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.MANDATES,
        recipientDetails: tx.payerName,
        status: tx.tranType,
        priority: UpiNotificationPriorityEnum.NORMAL,
      },
    };
  }

  private autopayExecutedSuccessPayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_SUCCESS_TEMPLATE,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.MANDATES,
        recipientDetails: tx.payerName,
        priority: UpiNotificationPriorityEnum.HIGH,
      },
    };
  }

  private autopayExecutedOneTimePayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_ONE_TIME_TEMPLATE,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.MANDATES,
        recipientDetails: tx.payerName,
        priority: UpiNotificationPriorityEnum.HIGH,
      },
    };
  }

  private autopayExecutedFailurePayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_FAILURE_TEMPLATE,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.MANDATES,
        recipientDetails: tx.payerName,
        result: tx.result,
        priority: UpiNotificationPriorityEnum.NORMAL,
      },
    };
  }

  private complaintResolvedPayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_COMPLAINT_RESOLVED_TEMPLATE,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.COMPLAINT,
        transactionId: tx.transactionId,
        resolution: tx.adjRemarks,
        priority: UpiNotificationPriorityEnum.NORMAL,
      },
    };
  }

  private preDebitMandateReminderPayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_PRE_DEBIT_MANDATE_REMINDER,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.MANDATES,
        transactionId: tx.transactionId,
        amount: tx.amount,
        mandateName: tx.payeeName,
        priority: UpiNotificationPriorityEnum.NORMAL,
      },
    };
  }

  private upiLitePaymentConfirmationPayload(tx: UpiTransaction): NotificationPayload {
    return {
      template: UpiNotificationTemplateEnum.OLIVE_UPI_LITE_PAYMENT_CONFIRMATION_TEMPLETE,
      params: {
        ...this.defaultParams,
        mode: UpiNotificationModeEnum.TRANSACTION_HISTORY,
        result: tx.result,
        amount: tx.amount,
        priority: UpiNotificationPriorityEnum.NORMAL,
      },
    };
  }
}

export default new FirebaseNotificationService();
