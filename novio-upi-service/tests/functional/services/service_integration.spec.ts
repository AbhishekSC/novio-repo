import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import testUtils from '@adonisjs/core/services/test_utils';
import FirebaseNotificationService, { type NotificationData } from '#services/firebase_notification_service';
import UpiService from '#services/upi_service';
import UpiTransactionService from '#services/upi_transaction_service';
import UpiCustomerDetail from '#models/upi_customer_detail';
import CustomerUpiAccount from '#models/customer_upi_account';
import UpiWebhookLog from '#models/upi_webhook_log';
import NovioNotificationProducer from '#producers/novio_notification_producer';
import NovioUpiVpaOrStatusProducer, {
  type NovioUpiVpaOrStatusParamsType,
} from '#producers/novio_upi_vpa_or_status_producer';
import UpiWebhookProducer, { type UpiWebhookParamsType } from '#producers/upi_webhook_producer';
import LoggingProducer, { type NovioLoggingPayloadType } from '#producers/novio_logging_producer';
import { AppPlatform, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import {
  CustomerUpiAccountTypeEnum,
  UpiApiSubFeatureEnum,
  UpiNotificationPriorityEnum,
  UpiNotificationTemplateEnum,
  UpiStatusEnum,
  UpiUrlTypeEnum,
} from '#contracts/enums/upi';
import type UpiTransaction from '#models/upi_transaction';

const notificationProducerStub = NovioNotificationProducer as unknown as {
  send: (options: Record<string, unknown>) => Promise<void>;
};

const vpaOrStatusProducerStub = NovioUpiVpaOrStatusProducer as unknown as {
  send: (options: NovioUpiVpaOrStatusParamsType) => Promise<void>;
};

const webhookProducerStub = UpiWebhookProducer as unknown as {
  send: (options: UpiWebhookParamsType) => Promise<void>;
};

const loggingProducerStub = LoggingProducer as unknown as {
  send: (options: NovioLoggingPayloadType) => Promise<void>;
};

test.group('Service integrations', (group) => {
  const originalNotificationSend = notificationProducerStub.send;
  const originalVpaOrStatusSend = vpaOrStatusProducerStub.send;
  const originalWebhookSend = webhookProducerStub.send;
  const originalLoggingSend = loggingProducerStub.send;

  group.each.setup(async () => {
    await testUtils.db().wrapInGlobalTransaction();

    return (): void => {
      notificationProducerStub.send = originalNotificationSend;
      vpaOrStatusProducerStub.send = originalVpaOrStatusSend;
      webhookProducerStub.send = originalWebhookSend;
      loggingProducerStub.send = originalLoggingSend;
    };
  });

  test('UpiTransactionService reads co-brand card summary from persisted customer details', async (): Promise<void> => {
    const novioCode = `NOVIO-${Date.now()}`;

    await UpiCustomerDetail.validateCreate({
      novioCode,
      mobile: 9876543210,
      deviceInfo: { platform: AppPlatform.ANDROID },
      cardSummary: {
        sbmStatus: 'CARD_ISSUED',
        sbmCardNumber: '1234',
        dcbStatus: 'CARD_ISSUED',
        dcbCardNumber: '9876',
      },
      upiStatus: UpiStatusEnum.REGISTERED,
    });

    assert.equal(await UpiTransactionService.getCoBrandCard(novioCode, '652923001234', 'credit'), 'SBM');
    assert.equal(await UpiTransactionService.getCoBrandCard(novioCode, '653097009876', 'credit'), 'DCB');
  });

  test('UpiTransactionService updates persisted customer UPI status and publishes status change', async (): Promise<void> => {
    const producerCalls: NovioUpiVpaOrStatusParamsType[] = [];
    vpaOrStatusProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };
    const customerDetails = await UpiCustomerDetail.validateCreate({
      novioCode: 'NOVIO-SVC-INT-02',
      mobile: 9876543211,
      deviceInfo: { platform: AppPlatform.IOS },
      upiStatus: UpiStatusEnum.REGISTERED,
    });

    await UpiTransactionService.updateCustomerUpiStatus(customerDetails.novioCode, UpiStatusEnum.ENABLED);
    await customerDetails.refresh();

    assert.equal(customerDetails.upiStatus, UpiStatusEnum.ENABLED);
    assert.deepEqual(producerCalls, [{ novioCode: 'NOVIO-SVC-INT-02', upiStatus: UpiStatusEnum.ENABLED }]);
  });

  test('UpiTransactionService persists VPA account and publishes primary bank VPA', async (): Promise<void> => {
    const producerCalls: NovioUpiVpaOrStatusParamsType[] = [];
    vpaOrStatusProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };

    await UpiTransactionService.storeUpiAccountVpa({
      novioCode: 'NOVIO-SVC-INT-03',
      accountType: 'SAVINGS',
      profileVpa: 'service.integration@upi',
      apiSubFeature: UpiApiSubFeatureEnum.VPA_PROFILE,
      isNovioCardLinked: false,
    } as UpiTransaction);

    const account = await CustomerUpiAccount.findOne({ vpa: 'service.integration@upi' });

    assert.ok(account);
    assert.equal(account.novioCode, 'NOVIO-SVC-INT-03');
    assert.equal(account.type, CustomerUpiAccountTypeEnum.BANK_ACCOUNT);
    assert.equal(account.isPrimary, true);
    assert.deepEqual(producerCalls, [{ novioCode: 'NOVIO-SVC-INT-03', vpa: 'service.integration@upi' }]);
  });

  test('UpiService persists webhook log and publishes webhook producer message', async (): Promise<void> => {
    const producerCalls: UpiWebhookParamsType[] = [];
    webhookProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };

    const result = await UpiService.consumeWebhook(
      'svc-int-transaction-01',
      { txnId: 'svc-int-txn-01', data: 'encrypted-payload' },
      UpiUrlTypeEnum.PAYMENT_CONFIRMATION,
    );
    const webhookLog = await UpiWebhookLog.findOne({ transactionId: 'svc-int-transaction-01' });

    assert.deepEqual(result, { success: true });
    assert.ok(webhookLog);
    assert.equal(webhookLog.retryCount, 0);
    assert.deepEqual(producerCalls, [{ id: webhookLog.id }]);
  });

  test('FirebaseNotificationService renders persisted template and publishes firebase payload', async (): Promise<void> => {
    const notificationCalls: Array<Record<string, unknown>> = [];
    const logs: NovioLoggingPayloadType[] = [];
    notificationProducerStub.send = async (options): Promise<void> => {
      notificationCalls.push(options);
    };
    loggingProducerStub.send = async (options): Promise<void> => {
      logs.push(options);
    };
    const templateName = UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_REQUEST_TEMPLATE;

    await FirebaseNotificationService.notify({
      channelId: 'high_importance_channel',
      novioCode: 'NOVIO-SVC-INT-04',
      template: templateName,
      params: {
        channelId: 'high_importance_channel',
        priority: UpiNotificationPriorityEnum.HIGH,
        recipientDetails: 'Integration User',
      },
    });

    assert.equal(notificationCalls.length, 1, JSON.stringify(logs));
    assert.equal(notificationCalls[0].channel, NotificationChannelEnum.FIREBASE);
    const payload = notificationCalls[0].payload as NotificationData;
    assert.equal(payload.notification.title, 'Integration User has sent you an Autopay request on your novio app');
    assert.equal(payload.notification.body, 'Tap to review and approve or decline the request.');
    assert.equal(payload.android.priority, UpiNotificationPriorityEnum.HIGH);
  });
});
