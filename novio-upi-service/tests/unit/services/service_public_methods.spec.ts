import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import { DateTime } from 'luxon';
import emitter from '@adonisjs/core/services/emitter';
import MonitoringService, { type MetricType } from '#services/monitoring_service';
import AnalyticsNotificationService from '#services/analytics_notifcation_service';
import FirebaseNotificationService, { type NotificationData } from '#services/firebase_notification_service';
import QueueService from '#services/queue_service';
import UpiService from '#services/upi_service';
import UpiTransactionRewardService from '#services/upi_transaction_reward_service';
import UpiTransactionService from '#services/upi_transaction_service';
import UpiCustomerDetail, { type CardSummaryType } from '#models/upi_customer_detail';
import UpiTransaction from '#models/upi_transaction';
import CustomerUpiAccount from '#models/customer_upi_account';
import UpiWebhookLog from '#models/upi_webhook_log';
import NovioNotificationProducer from '#producers/novio_notification_producer';
import { notificationTemplates } from '#helpers/templates/notificaiton_template';
import NovioUpiRewardProducer, { type NovioUpiRewardParamsType } from '#producers/novio_upi_reward_producer';
import NovioUpiVpaOrStatusProducer, {
  type NovioUpiVpaOrStatusParamsType,
} from '#producers/novio_upi_vpa_or_status_producer';
import UpiWebhookProducer, { type UpiWebhookParamsType } from '#producers/upi_webhook_producer';
import LoggingProducer, { type NovioLoggingPayloadType } from '#producers/novio_logging_producer';
import OliveService from '#libraries/olive/index';
import { ResponseStatusEnum } from '#libraries/olive/contract/enum/index';
import { AppPlatform, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import {
  CustomerUpiAccountTypeEnum,
  RewardsTransactionPurposeEnum,
  UpiApiFeatureEnum,
  UpiApiSubFeatureEnum,
  UpiWebhookEventQueueEventEnum,
  UpiNotificationModeEnum,
  UpiNotificationPriorityEnum,
  UpiNotificationTemplateEnum,
  UpiStatusEnum,
  UpiTransactionSubTypeEnum,
  UpiUrlTypeEnum,
  UpiWebhookLogApiTypeEnum,
  UpiWebhookLogStatusEnum,
  UpiWebhookLogTransactionTypeEnum,
  UserTransactionType,
} from '#contracts/enums/upi';
import type { UpiActionWebhookPayloadType, UpiProfileVpaWebhookPayloadType } from '#types/upi';

type Method<TName extends string, TArgs extends unknown[] = unknown[], TReturn = unknown> = Record<
  TName,
  (...args: TArgs) => TReturn
>;

const upiCustomerDetailStub = UpiCustomerDetail as unknown as {
  findOne: (values: Record<string, unknown>) => Promise<unknown>;
  validateUpdate: (id: string, values: Record<string, unknown>) => Promise<unknown>;
};

const customerUpiAccountStub = CustomerUpiAccount as unknown as {
  findOne: (values: Record<string, unknown>) => Promise<unknown>;
  validateCreate: (values: Record<string, unknown>) => Promise<unknown>;
  validateUpdate: (id: string, values: Record<string, unknown>) => Promise<unknown>;
};

const upiTransactionModelStub = UpiTransaction as unknown as {
  findOne: (values: Record<string, unknown>) => Promise<unknown>;
  validateCreate: (values: Record<string, unknown>) => Promise<unknown>;
  query: () => unknown;
};

const notificationTemplateStub = notificationTemplates as unknown as {
  findOne: (values: Record<string, unknown>) => Promise<unknown>;
};

const notificationProducerStub = NovioNotificationProducer as unknown as {
  send: (options: Record<string, unknown>) => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
};

const rewardProducerStub = NovioUpiRewardProducer as unknown as {
  send: (options: NovioUpiRewardParamsType) => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
};

const vpaOrStatusProducerStub = NovioUpiVpaOrStatusProducer as unknown as {
  send: (options: NovioUpiVpaOrStatusParamsType) => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
};

const webhookProducerStub = UpiWebhookProducer as unknown as {
  send: (options: UpiWebhookParamsType) => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
};

const loggingProducerStub = LoggingProducer as unknown as {
  send: (options: NovioLoggingPayloadType) => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
};

const oliveServiceStub = OliveService as unknown as {
  generateToken: (...args: unknown[]) => Promise<unknown>;
  getconfigKeys: () => Record<string, unknown>;
  getAppId: (platform: string) => string;
};

test.group('MonitoringService', (group) => {
  const emitterStub = emitter as unknown as Method<'emit', [string, Record<string, unknown>], void>;
  const originalEmit = emitterStub.emit;

  group.each.setup(() => {
    return (): void => {
      emitterStub.emit = originalEmit;
    };
  });

  test('emits monitoring metrics with app-monitoring context', async (): Promise<void> => {
    const events: Array<{ event: string; payload: Record<string, unknown> }> = [];
    emitterStub.emit = (event, payload): void => {
      events.push({ event, payload });
    };

    await MonitoringService.logMetric({
      code: MonitoringCode.NOTIFICATION_SERVICE_ANALYTICS_NOTIFICATION,
      status: 'success',
      novioCode: 'NOVIO001',
      idempotencyKey: 'idem-1',
      payload: { transactionId: 'txn-1' },
    });

    assert.equal(events.length, 1);
    assert.equal(events[0].event, 'log-metric');
    assert.equal(events[0].payload.context, 'app-monitoring');
    assert.equal(events[0].payload.status, 'success');
    assert.deepEqual(events[0].payload.payload, { transactionId: 'txn-1' });
  });
});

test.group('AnalyticsNotificationService', (group) => {
  const originalFindOne = upiCustomerDetailStub.findOne;
  const originalNotificationSend = notificationProducerStub.send;
  const originalLogMetric = MonitoringService.logMetric;

  group.each.setup(() => {
    return (): void => {
      upiCustomerDetailStub.findOne = originalFindOne;
      notificationProducerStub.send = originalNotificationSend;
      MonitoringService.logMetric = originalLogMetric;
    };
  });

  test('resolves credit and bank account VPA types', () => {
    assert.equal(AnalyticsNotificationService.resolveVpaType(' credit '), CustomerUpiAccountTypeEnum.CREDIT);
    assert.equal(AnalyticsNotificationService.resolveVpaType('SOD'), CustomerUpiAccountTypeEnum.CREDIT);
    assert.equal(AnalyticsNotificationService.resolveVpaType('SAVINGS'), CustomerUpiAccountTypeEnum.BANK_ACCOUNT);
    assert.equal(AnalyticsNotificationService.resolveVpaType(null), null);
  });

  test('sends CleverTap and Mixpanel notifications for debit payment events', async (): Promise<void> => {
    const producerCalls: Array<Record<string, unknown>> = [];
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => ({
      upiStatus: UpiStatusEnum.ACTIVATED,
    });
    notificationProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };

    await AnalyticsNotificationService.sendNotification({
      novioCode: 'NOVIO002',
      transactionId: 'transaction-1',
      apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
      apiSubFeature: UpiApiSubFeatureEnum.PAYMENTS,
      result: UpiWebhookLogStatusEnum.SUCCESS,
      txnId: 'txn-1',
      rrn: 'rrn-1',
      amount: '100',
      payeeMcc: '0000',
      purposeCode: '00',
      initmode: '00',
      payerAccountType: 'SAVINGS',
      payerIfsc: 'HDFC0001',
      payeeAccountType: 'SAVINGS',
      payeeIfsc: 'ICIC0001',
      isNovioCardTxn: false,
      isFirstUpiPayment: true,
      isFirstNovioCreditTransaction: false,
      isNovioCardLinked: false,
      createdAt: DateTime.fromISO('2026-07-29T00:00:00.000Z'),
    } as UpiTransaction);

    assert.equal(producerCalls.length, 2);
    assert.deepEqual(
      producerCalls.map((call) => call.channel).sort(),
      [NotificationChannelEnum.CLEVER_TAP, NotificationChannelEnum.MIX_PANEL].sort(),
    );
    assert.equal(producerCalls[0].novioCode, 'NOVIO002');
  });

  test('builds analytics events for credit, account linked, lite, and collect transactions', async (): Promise<void> => {
    const producerCalls: Array<Record<string, unknown>> = [];
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => ({
      upiStatus: UpiStatusEnum.ENABLED,
    });
    notificationProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };

    const transactions = [
      {
        novioCode: 'NOVIO012',
        transactionId: 'credit-transaction',
        apiFeature: UpiApiFeatureEnum.CREDIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.PAYMENTS,
        rrn: 'rrn-credit',
        amount: '250',
        result: UpiWebhookLogStatusEnum.SUCCESS,
        txnId: 'txn-credit',
        payeeIfsc: 'ICIC0001',
        payerIfsc: 'HDFC0001',
        timestamp: '2026-07-29T05:00:00.000Z',
      },
      {
        novioCode: 'NOVIO012',
        transactionId: 'account-transaction',
        apiFeature: UpiApiFeatureEnum.ACCOUNT_LINKED,
        apiSubFeature: UpiApiSubFeatureEnum.PARTNER_ONBOARDING,
        accountType: 'CREDIT',
        bankName: 'DCB',
        bankIfsc: 'DCBL0001',
        isNovioCardLinked: true,
        novioCardIssuer: 'DCB',
        accountNumber: '653097009876',
        isFirstAccountLinked: true,
        mobile: '9876543210',
        timestamp: '2026-07-29T05:00:00.000Z',
      },
      {
        novioCode: 'NOVIO012',
        transactionId: 'lite-transaction',
        apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.UPI_LITE,
        liteSubType: 'UPI Lite Payment',
        purposeCode: '44',
        payerIfsc: 'HDFC0001',
        amount: '75',
        result: UpiWebhookLogStatusEnum.SUCCESS,
        code: '00',
        errorMessage: '',
        rrn: 'rrn-lite',
        txnId: 'txn-lite',
        payeeMcc: '0000',
        payeeAccountType: 'SAVINGS',
        payeeIfsc: 'ICIC0001',
        timestamp: '2026-07-29T05:00:00.000Z',
        isNovioCardLinked: false,
      },
      {
        novioCode: 'NOVIO012',
        transactionId: 'collect-transaction',
        apiFeature: UpiApiFeatureEnum.COLLECT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.COLLECT,
        collectStatus: 'APPROVED',
        txnId: 'txn-collect',
        rrn: 'rrn-collect',
        amount: '125',
        payeeVpa: 'merchant@upi',
        payerVpa: 'payer@upi',
        expiryTime: '2026-07-30T05:00:00.000Z',
        code: '00',
        timestamp: '2026-07-29T05:00:00.000Z',
        isNovioCardLinked: false,
      },
    ] as unknown as UpiTransaction[];

    for (const transaction of transactions) {
      await AnalyticsNotificationService.sendNotification(transaction);
    }

    const eventNames = producerCalls.map((call) => call.notificationCode);
    assert.equal(
      eventNames.filter((event) => event === UpiWebhookEventQueueEventEnum.UPI_API_PAYMENT_RECEIVED).length,
      2,
    );
    assert.equal(
      eventNames.filter((event) => event === UpiWebhookEventQueueEventEnum.UPI_API_ACCOUNT_LINKED).length,
      2,
    );
    assert.equal(eventNames.filter((event) => event === UpiWebhookEventQueueEventEnum.UPI_API_LITE_ACTION).length, 2);
    assert.equal(eventNames.filter((event) => event === UpiWebhookEventQueueEventEnum.UPI_API_COLLECT).length, 2);

    const accountLinkedPayload = producerCalls.find(
      (call) => call.notificationCode === UpiWebhookEventQueueEventEnum.UPI_API_ACCOUNT_LINKED,
    )?.payload as { profilePayload: { profileData: Record<string, unknown> } };
    assert.equal(accountLinkedPayload.profilePayload.profileData.upi_credit_account_vpa, true);
    assert.equal(accountLinkedPayload.profilePayload.profileData.novio_card_status, 'ADDED');
  });

  test('logs monitoring metric when no analytics rule matches', async (): Promise<void> => {
    const metrics: MetricType[] = [];
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => null;
    MonitoringService.logMetric = async (metric): Promise<void> => {
      metrics.push(metric);
    };

    await AnalyticsNotificationService.sendNotification({
      novioCode: 'NOVIO003',
      transactionId: 'transaction-2',
      apiFeature: UpiApiFeatureEnum.DEFAULT,
      apiSubFeature: UpiApiSubFeatureEnum.DEFAULT,
      urlType: 'UNKNOWN',
    } as UpiTransaction);

    assert.equal(metrics.length, 1);
    assert.equal(metrics[0].status, 'error');
    assert.equal(metrics[0].error?.message, 'No matching event found for UPI transaction');
  });
});

test.group('FirebaseNotificationService', (group) => {
  const originalTemplateFindOne = notificationTemplateStub.findOne;
  const originalNotificationSend = notificationProducerStub.send;
  const originalLoggingSend = loggingProducerStub.send;
  const originalNotify = FirebaseNotificationService.notify;

  group.each.setup(() => {
    return (): void => {
      notificationTemplateStub.findOne = originalTemplateFindOne;
      notificationProducerStub.send = originalNotificationSend;
      loggingProducerStub.send = originalLoggingSend;
      FirebaseNotificationService.notify = originalNotify;
    };
  });

  test('renders template and sends firebase notification payload', async (): Promise<void> => {
    const producerCalls: Array<Record<string, unknown>> = [];
    notificationProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };

    await FirebaseNotificationService.notify({
      channelId: 'high_importance_channel',
      novioCode: 'NOVIO004',
      template: UpiNotificationTemplateEnum.OLIVE_UPI_COLLECT_REQUEST_TEMPLATE,
      params: {
        channelId: 'high_importance_channel',
        screen: 'COLLECT_SCREEN',
        mode: UpiNotificationModeEnum.COLLECT,
        priority: UpiNotificationPriorityEnum.HIGH,
        recipientDetails: 'Merchant',
        amount: '500',
      },
    });

    assert.equal(producerCalls.length, 1);
    assert.equal(producerCalls[0].channel, NotificationChannelEnum.FIREBASE);
    const payload = producerCalls[0].payload as NotificationData;
    assert.match(payload.notification.title, /Merchant has requested money/);
    assert.match(payload.notification.body, /Rs 500 will be debited/);
    assert.equal(payload.android.priority, UpiNotificationPriorityEnum.HIGH);
    assert.equal(payload.apns.headers['apns-priority'], '10');
  });

  test('logs when firebase notification template is missing', async (): Promise<void> => {
    const logs: NovioLoggingPayloadType[] = [];
    loggingProducerStub.send = async (options): Promise<void> => {
      logs.push(options);
    };

    await FirebaseNotificationService.notify({
      channelId: 'high_importance_channel',
      novioCode: 'NOVIO005',
      template: 'NON_EXISTENT_TEMPLATE' as UpiNotificationTemplateEnum,
      params: {},
    });

    assert.equal(logs.length, 1);
    assert.equal(logs[0].novioCode, 'NOVIO005');
    assert.equal(logs[0].identifier, 'NON_EXISTENT_TEMPLATE');
    assert.match(String(logs[0].errorMessage), /Notification template not found/);
  });

  test('routes matching UPI transactions to firebase notification templates', async (): Promise<void> => {
    const notifyCalls: Array<Parameters<typeof FirebaseNotificationService.notify>[0]> = [];
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => ({ novioCode: 'NOVIO013' });
    FirebaseNotificationService.notify = async (payload): Promise<void> => {
      notifyCalls.push(payload);
    };

    const baseTransaction = {
      novioCode: 'NOVIO013',
      transactionId: 'firebase-transaction',
      amount: '100',
      payeeName: 'Merchant',
      payerName: 'Customer',
      adjRemarks: 'Complaint resolved',
      result: UpiWebhookLogStatusEnum.SUCCESS,
      urlType: UpiUrlTypeEnum.PAYMENT_CONFIRMATION,
    };
    const transactions = [
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.REQ_AUTH_DETAILS,
        tranType: UpiWebhookLogTransactionTypeEnum.COLLECT,
        urlType: UpiUrlTypeEnum.COLLECT,
        seqNum: '1',
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
        tranType: UpiWebhookLogTransactionTypeEnum.COLLECT,
        purposeCode: '14',
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
        tranType: UpiWebhookLogTransactionTypeEnum.COLLECT,
        purposeCode: '00',
        initmode: '11',
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE,
        tranType: UpiWebhookLogTransactionTypeEnum.CREATE,
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE,
        tranType: UpiWebhookLogTransactionTypeEnum.UPDATE,
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.RESP_MANDATE,
        tranType: UpiWebhookLogTransactionTypeEnum.REVOKE,
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.RESP_PAY,
        tranType: UpiWebhookLogTransactionTypeEnum.PAYMENT,
        purposeCode: '14',
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.RESP_PAY,
        tranType: UpiWebhookLogTransactionTypeEnum.PAYMENT,
        purposeCode: '00',
        initmode: '11',
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.RESP_PAY,
        tranType: UpiWebhookLogTransactionTypeEnum.PAYMENT,
        result: UpiWebhookLogStatusEnum.FAILURE,
        purposeCode: '14',
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.RESP_COMPLAINT,
        tranType: UpiWebhookLogTransactionTypeEnum.PAYMENT,
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE_CUSTOMER,
        tranType: UpiWebhookLogTransactionTypeEnum.COLLECT,
      },
      {
        ...baseTransaction,
        api: UpiWebhookLogApiTypeEnum.RESP_PAY,
        tranType: UpiWebhookLogTransactionTypeEnum.PAYMENT,
        purposeCode: '41',
      },
    ] as UpiTransaction[];

    for (const transaction of transactions) {
      await FirebaseNotificationService.sendNotification(transaction);
    }

    assert.deepEqual(
      notifyCalls.map((call) => call.template),
      [
        UpiNotificationTemplateEnum.OLIVE_UPI_COLLECT_REQUEST_TEMPLATE,
        UpiNotificationTemplateEnum.OLIVE_UPI_RECURRING_AUTOPAY_REQUEST_TEMPLATE,
        UpiNotificationTemplateEnum.OLIVE_UPI_ONETIME_AUTOPAY_REQUEST_TEMPLATE,
        UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_REQUEST_TEMPLATE,
        UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_UPDATE_REQUEST_TEMPLATE,
        UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_REVOKE_REQUEST_TEMPLATE,
        UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_SUCCESS_TEMPLATE,
        UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_ONE_TIME_TEMPLATE,
        UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_FAILURE_TEMPLATE,
        UpiNotificationTemplateEnum.OLIVE_UPI_COMPLAINT_RESOLVED_TEMPLATE,
        UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_PRE_DEBIT_MANDATE_REMINDER,
        UpiNotificationTemplateEnum.OLIVE_UPI_LITE_PAYMENT_CONFIRMATION_TEMPLETE,
      ],
    );
    assert.equal(notifyCalls[0].params.mode, UpiNotificationModeEnum.MANDATES);
    assert.equal(notifyCalls[8].params.result, UpiWebhookLogStatusEnum.FAILURE);
  });

  test('logs when firebase send notification cannot find customer details', async (): Promise<void> => {
    const logs: NovioLoggingPayloadType[] = [];
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => null;
    loggingProducerStub.send = async (options): Promise<void> => {
      logs.push(options);
    };

    await FirebaseNotificationService.sendNotification({
      novioCode: 'NOVIO014',
      transactionId: 'missing-customer-transaction',
      api: UpiWebhookLogApiTypeEnum.RESP_PAY,
      tranType: UpiWebhookLogTransactionTypeEnum.PAYMENT,
      urlType: UpiUrlTypeEnum.PAYMENT_CONFIRMATION,
    } as UpiTransaction);

    assert.equal(logs.length, 1);
    assert.equal(logs[0].novioCode, 'NOVIO014');
    assert.match(String(logs[0].errorMessage), /Customer details not found/);
  });
});

test.group('UpiTransactionRewardService', (group) => {
  const transactionServiceStub = UpiTransactionService as unknown as {
    getCoBrandCard: (novioCode: string, accountNumber?: string, accountType?: string) => Promise<string | null>;
  };
  const originalGetCoBrandCard = transactionServiceStub.getCoBrandCard;
  const originalRewardSend = rewardProducerStub.send;

  group.each.setup(() => {
    return (): void => {
      transactionServiceStub.getCoBrandCard = originalGetCoBrandCard;
      rewardProducerStub.send = originalRewardSend;
    };
  });

  test('calculates coins using percentage and limit', () => {
    assert.equal(
      UpiTransactionRewardService.calculateNovioCoinsForUpiTransaction({
        amount: 1000,
        limit: 25,
        percentage: 5,
      }),
      25,
    );
    assert.equal(
      UpiTransactionRewardService.calculateNovioCoinsForUpiTransaction({
        amount: 99,
        limit: 500,
        percentage: 5,
      }),
      4,
    );
  });

  test('sends reward for successful debit payment transactions', async (): Promise<void> => {
    const rewardCalls: NovioUpiRewardParamsType[] = [];
    transactionServiceStub.getCoBrandCard = async (): Promise<string | null> => null;
    rewardProducerStub.send = async (options): Promise<void> => {
      rewardCalls.push(options);
    };

    await UpiTransactionRewardService.assignReward({
      result: UpiWebhookLogStatusEnum.SUCCESS,
      subType: UpiTransactionSubTypeEnum.DEBIT,
      tranType: UpiWebhookLogTransactionTypeEnum.PAYMENT,
      amount: '100',
      txnId: 'txn-2',
      payerAccountNumber: '1234567890',
      payeeMcc: '0000',
      novioCode: 'NOVIO006',
    } as UpiTransaction);

    assert.equal(rewardCalls.length, 1);
    assert.equal(rewardCalls[0].novioCode, 'NOVIO006');
    assert.equal(rewardCalls[0].txnId, 'txn-2');
    assert.equal(rewardCalls[0].userType, UserTransactionType.P2P);
    assert.equal(rewardCalls[0].transactionPurpose, RewardsTransactionPurposeEnum.UPI_P2P_EARNED);
  });

  test('does not send reward for failed transactions', async (): Promise<void> => {
    const rewardCalls: NovioUpiRewardParamsType[] = [];
    rewardProducerStub.send = async (options): Promise<void> => {
      rewardCalls.push(options);
    };

    await UpiTransactionRewardService.assignReward({
      result: UpiWebhookLogStatusEnum.FAILURE,
      subType: UpiTransactionSubTypeEnum.DEBIT,
      tranType: UpiWebhookLogTransactionTypeEnum.PAYMENT,
      amount: '100',
    } as UpiTransaction);

    assert.equal(rewardCalls.length, 0);
  });
});

test.group('UpiTransactionService', (group) => {
  const originalCustomerFindOne = upiCustomerDetailStub.findOne;
  const originalCustomerUpdate = upiCustomerDetailStub.validateUpdate;
  const originalAccountFindOne = customerUpiAccountStub.findOne;
  const originalAccountCreate = customerUpiAccountStub.validateCreate;
  const originalAccountUpdate = customerUpiAccountStub.validateUpdate;
  const originalVpaOrStatusSend = vpaOrStatusProducerStub.send;
  const originalTransactionFindOne = upiTransactionModelStub.findOne;
  const originalTransactionCreate = upiTransactionModelStub.validateCreate;
  const originalTransactionQuery = upiTransactionModelStub.query;
  const originalGetCoBrandCard = UpiTransactionService.getCoBrandCard;

  group.each.setup(() => {
    return (): void => {
      upiCustomerDetailStub.findOne = originalCustomerFindOne;
      upiCustomerDetailStub.validateUpdate = originalCustomerUpdate;
      customerUpiAccountStub.findOne = originalAccountFindOne;
      customerUpiAccountStub.validateCreate = originalAccountCreate;
      customerUpiAccountStub.validateUpdate = originalAccountUpdate;
      vpaOrStatusProducerStub.send = originalVpaOrStatusSend;
      upiTransactionModelStub.findOne = originalTransactionFindOne;
      upiTransactionModelStub.validateCreate = originalTransactionCreate;
      upiTransactionModelStub.query = originalTransactionQuery;
      UpiTransactionService.getCoBrandCard = originalGetCoBrandCard;
    };
  });

  test('resolves credit and bank VPA account types', () => {
    assert.equal(UpiTransactionService.resolveVpaType('credit'), CustomerUpiAccountTypeEnum.CREDIT);
    assert.equal(UpiTransactionService.resolveVpaType('SOD'), CustomerUpiAccountTypeEnum.CREDIT);
    assert.equal(UpiTransactionService.resolveVpaType('SAVINGS'), CustomerUpiAccountTypeEnum.BANK_ACCOUNT);
    assert.equal(UpiTransactionService.resolveVpaType(''), null);
  });

  test('matches co-brand card issuer from customer card summary', async (): Promise<void> => {
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => ({
      cardSummary: {
        sbmCardNumber: '1234',
        dcbCardNumber: '9876',
      } satisfies CardSummaryType,
    });

    assert.equal(await UpiTransactionService.getCoBrandCard('NOVIO007', '652923001234', 'credit'), 'SBM');
    assert.equal(await UpiTransactionService.getCoBrandCard('NOVIO007', '653097009876', 'credit'), 'DCB');
    assert.equal(await UpiTransactionService.getCoBrandCard('NOVIO007', '123450009876', 'credit'), null);
    assert.equal(await UpiTransactionService.getCoBrandCard('NOVIO007', '653097009876', 'savings'), null);
  });

  test('updates customer UPI status when current status is not activated', async (): Promise<void> => {
    const producerCalls: NovioUpiVpaOrStatusParamsType[] = [];
    const updateCalls: Array<{ id: string; values: Record<string, unknown> }> = [];
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => ({
      id: 'customer-id',
      upiStatus: UpiStatusEnum.REGISTERED,
    });
    vpaOrStatusProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };
    upiCustomerDetailStub.validateUpdate = async (id, values): Promise<unknown> => {
      updateCalls.push({ id, values });
      return values;
    };

    await UpiTransactionService.updateCustomerUpiStatus('NOVIO008', UpiStatusEnum.ENABLED);

    assert.deepEqual(producerCalls, [{ novioCode: 'NOVIO008', upiStatus: UpiStatusEnum.ENABLED }]);
    assert.deepEqual(updateCalls, [{ id: 'customer-id', values: { upiStatus: UpiStatusEnum.ENABLED } }]);
  });

  test('stores a primary bank VPA account and publishes VPA status', async (): Promise<void> => {
    const createCalls: Array<Record<string, unknown>> = [];
    const producerCalls: NovioUpiVpaOrStatusParamsType[] = [];
    customerUpiAccountStub.findOne = async (): Promise<unknown> => null;
    customerUpiAccountStub.validateCreate = async (values): Promise<unknown> => {
      createCalls.push(values);
      return values;
    };
    vpaOrStatusProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };

    await UpiTransactionService.storeUpiAccountVpa({
      novioCode: 'NOVIO009',
      accountType: 'SAVINGS',
      profileVpa: 'customer@upi',
      apiSubFeature: UpiApiSubFeatureEnum.VPA_PROFILE,
      isNovioCardLinked: false,
    } as UpiTransaction);

    assert.deepEqual(producerCalls, [{ novioCode: 'NOVIO009', vpa: 'customer@upi' }]);
    assert.deepEqual(createCalls, [
      {
        novioCode: 'NOVIO009',
        vpa: 'customer@upi',
        accountType: 'SAVINGS',
        isNovioCard: false,
        type: CustomerUpiAccountTypeEnum.BANK_ACCOUNT,
        isPrimary: true,
      },
    ]);
  });

  test('updates an existing VPA account and skips invalid VPA transactions', async (): Promise<void> => {
    const updateCalls: Array<{ id: string; values: Record<string, unknown> }> = [];
    const createCalls: Array<Record<string, unknown>> = [];
    const producerCalls: NovioUpiVpaOrStatusParamsType[] = [];
    customerUpiAccountStub.findOne = async (): Promise<unknown> => ({
      id: 'account-id',
      isPrimary: true,
    });
    customerUpiAccountStub.validateUpdate = async (id, values): Promise<unknown> => {
      updateCalls.push({ id, values });
      return values;
    };
    customerUpiAccountStub.validateCreate = async (values): Promise<unknown> => {
      createCalls.push(values);
      return values;
    };
    vpaOrStatusProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };

    await UpiTransactionService.storeUpiAccountVpa({
      novioCode: 'NOVIO019',
      accountType: 'CREDIT',
      profileVpa: 'credit@upi',
      apiSubFeature: UpiApiSubFeatureEnum.VPA_PROFILE,
      isNovioCardLinked: true,
    } as UpiTransaction);
    await UpiTransactionService.storeUpiAccountVpa({
      novioCode: 'NOVIO019',
      accountType: '',
      profileVpa: 'skip@upi',
      apiSubFeature: UpiApiSubFeatureEnum.PAYMENTS,
    } as UpiTransaction);

    assert.deepEqual(updateCalls, [
      {
        id: 'account-id',
        values: {
          vpa: 'credit@upi',
          type: CustomerUpiAccountTypeEnum.CREDIT,
          accountType: 'CREDIT',
          isNovioCard: true,
          isPrimary: true,
        },
      },
    ]);
    assert.equal(createCalls.length, 0);
    assert.equal(producerCalls.length, 0);
  });

  test('skips customer status updates for missing or activated customers', async (): Promise<void> => {
    const producerCalls: NovioUpiVpaOrStatusParamsType[] = [];
    const updateCalls: Array<Record<string, unknown>> = [];
    vpaOrStatusProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };
    upiCustomerDetailStub.validateUpdate = async (_id, values): Promise<unknown> => {
      updateCalls.push(values);
      return values;
    };

    upiCustomerDetailStub.findOne = async (): Promise<unknown> => null;
    await UpiTransactionService.updateCustomerUpiStatus('NOVIO020', UpiStatusEnum.REGISTERED);

    upiCustomerDetailStub.findOne = async (): Promise<unknown> => ({
      id: 'customer-id',
      upiStatus: UpiStatusEnum.ACTIVATED,
    });
    await UpiTransactionService.updateCustomerUpiStatus('NOVIO020', UpiStatusEnum.ENABLED);

    assert.equal(producerCalls.length, 0);
    assert.equal(updateCalls.length, 0);
  });

  test('returns existing transaction without creating a duplicate webhook transaction', async (): Promise<void> => {
    const existingTransaction = { id: 'upi-transaction-id', upiWebhookLogId: 'webhook-log-id' };
    const createCalls: Array<Record<string, unknown>> = [];
    upiTransactionModelStub.findOne = async (): Promise<unknown> => existingTransaction;
    upiTransactionModelStub.validateCreate = async (values): Promise<unknown> => {
      createCalls.push(values);
      return values;
    };

    const result = await UpiTransactionService.storeFromWebhookLog({
      upiWebhookLogId: 'webhook-log-id',
      transactionId: 'transaction-existing',
      response: {} as UpiProfileVpaWebhookPayloadType,
      urlType: UpiUrlTypeEnum.PROFILE_VPA,
      novioCode: 'NOVIO015',
    });

    assert.deepEqual(result, existingTransaction);
    assert.equal(createCalls.length, 0);
  });

  test('stores profile VPA webhook transactions with derived bank and account metadata', async (): Promise<void> => {
    const createCalls: Array<Record<string, unknown>> = [];
    const statusCalls: NovioUpiVpaOrStatusParamsType[] = [];
    upiTransactionModelStub.findOne = async (): Promise<unknown> => null;
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => null;
    vpaOrStatusProducerStub.send = async (options): Promise<void> => {
      statusCalls.push(options);
    };
    upiTransactionModelStub.validateCreate = async (values): Promise<unknown> => {
      createCalls.push(values);
      return values;
    };

    const result = await UpiTransactionService.storeFromWebhookLog({
      upiWebhookLogId: 'profile-webhook-log-id',
      transactionId: 'profile-transaction-id',
      response: {
        profileVpa: 'profile@upi',
        mobileNumber: '9876543210',
        partnerCustId: 'partner-customer-id',
        accountNumber: '1234567890',
        ifsc: 'HDFC0001234',
        actype: 'CREDIT',
        vpa: '@hdfc',
        name: 'Profile Customer',
      },
      urlType: UpiUrlTypeEnum.PROFILE_VPA,
      novioCode: 'NOVIO016',
    });

    assert.deepEqual(result, createCalls[0]);
    assert.equal(statusCalls.length, 0);
    assert.equal(createCalls[0].apiFeature, UpiApiFeatureEnum.VPA_UPDATED);
    assert.equal(createCalls[0].apiSubFeature, UpiApiSubFeatureEnum.VPA_PROFILE);
    assert.equal(createCalls[0].bankPartner, 'HDFC');
    assert.equal(createCalls[0].accountLinkType, 'Credit Card');
  });

  test('stores onboarding webhook transactions with first-account metadata', async (): Promise<void> => {
    const createCalls: Array<Record<string, unknown>> = [];
    const statusCalls: NovioUpiVpaOrStatusParamsType[] = [];
    upiTransactionModelStub.findOne = async (): Promise<unknown> => null;
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => ({
      id: 'customer-id',
      upiStatus: UpiStatusEnum.REGISTERED,
      cardSummary: { sbmCardNumber: '1234' } satisfies CardSummaryType,
    });
    upiCustomerDetailStub.validateUpdate = async (_id, values): Promise<unknown> => values;
    vpaOrStatusProducerStub.send = async (options): Promise<void> => {
      statusCalls.push(options);
    };
    upiTransactionModelStub.query = (): unknown => {
      const query = {
        where: (): unknown => query,
        andWhere: (): unknown => query,
        count: (): unknown => query,
        pojo: async (): Promise<
          {
            count: number;
          }[]
        > => [{ count: 0 }],
      };
      return query;
    };
    upiTransactionModelStub.validateCreate = async (values): Promise<unknown> => {
      createCalls.push(values);
      return values;
    };

    const result = await UpiTransactionService.storeFromWebhookLog({
      upiWebhookLogId: 'onboarding-webhook-log-id',
      transactionId: 'onboarding-transaction-id',
      response: {
        partnerCustId: 'partner-customer-id',
        accountnumber: '652923001234',
        acType: 'CREDIT',
        vpa: 'onboard@upi',
        ifsc: 'STCB0001234',
        bankname: 'SBM Bank',
        name: 'Onboard Customer',
        mobilenumber: '9876543210',
        timeStamp: '2026-07-29T05:00:00.000Z',
      },
      urlType: UpiUrlTypeEnum.PARTNER_BANK_ONBOARDED,
      novioCode: 'NOVIO021',
    });

    assert.deepEqual(result, createCalls[0]);
    assert.deepEqual(statusCalls, [{ novioCode: 'NOVIO021', upiStatus: UpiStatusEnum.REGISTERED }]);
    assert.equal(createCalls[0].apiFeature, UpiApiFeatureEnum.ACCOUNT_LINKED);
    assert.equal(createCalls[0].apiSubFeature, UpiApiSubFeatureEnum.PARTNER_ONBOARDING);
    assert.equal(createCalls[0].bankPartner, 'SBM');
    assert.equal(createCalls[0].isNovioCardLinked, true);
    assert.equal(createCalls[0].isFirstAccountLinked, true);
    assert.equal(createCalls[0].accountLinkType, 'Credit Card');
  });

  test('stores action webhook transactions with payer, payee, mandate, and complaint details', async (): Promise<void> => {
    const createCalls: Array<Record<string, unknown>> = [];
    upiTransactionModelStub.findOne = async (): Promise<unknown> => null;
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => null;
    upiTransactionModelStub.query = (): unknown => ({
      where: () => ({
        where: () => ({
          where: () => ({
            where: () => ({
              pojo: () => ({
                count: async () => [{ count: 0 }],
              }),
            }),
          }),
        }),
      }),
    });
    upiTransactionModelStub.validateCreate = async (values): Promise<unknown> => {
      createCalls.push(values);
      return values;
    };

    const actionResponse: UpiActionWebhookPayloadType = {
      code: '00',
      partnerCustId: 'partner-customer-id',
      msg: 'SUCCESS',
      result: UpiWebhookLogStatusEnum.SUCCESS,
      txnId: 'action-txn-id',
      tranType: UpiWebhookLogTransactionTypeEnum.COLLECT,
      api: UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
      subType: UpiTransactionSubTypeEnum.DEBIT,
      rrn: 'rrn-action',
      orderId: 'order-id',
      amount: '350',
      initmode: '00',
      purpose: '14',
      prodType: 'UPI',
      remarks: 'collect approved',
      payerInfo: {
        name: 'Payer',
        mobilenumber: '9876543210',
        accountnumber: 'payer-account',
        vpa: 'payer@upi',
        accounttype: 'SAVINGS',
        ifsc: 'HDFC0001',
        code: '0000',
      },
      payeeInfo: {
        name: 'Payee',
        mobilenumber: '9876543211',
        accountnumber: 'payee-account',
        vpa: 'payee@upi',
        accounttype: 'SAVINGS',
        ifsc: 'ICIC0001',
        code: '5411',
      },
      complaintInfo: {
        adjCode: '00',
        adjFlag: 'SUCCESS',
        adjRemarks: 'Resolved',
        complaintResolved: 'Y',
      },
      mandateInfo: {
        umn: 'UMN001',
        initiatedBy: 'PAYER',
        mandateType: 'CREATE',
        rulevalue: '1',
        ruletype: 'MAX',
        mandateName: 'Mandate',
        reccurencePattren: 'MONTHLY',
        validityStart: '2026-07-29',
        validityEnd: '2027-07-29',
        amountrule: 'MAX',
        amountrulevalue: '1000',
        blockfund: 'N',
        sharetopayee: 'Y',
        seqNum: '1',
      },
      refUrl: 'https://example.com/ref',
      timeStamp: '2026-07-29T05:00:00.000Z',
      expiryTime: '2026-07-30T05:00:00.000Z',
    };

    await UpiTransactionService.storeFromWebhookLog({
      upiWebhookLogId: 'action-webhook-log-id',
      transactionId: 'action-transaction-id',
      response: actionResponse,
      urlType: UpiUrlTypeEnum.PAYMENT_CONFIRMATION,
      novioCode: 'NOVIO017',
    });

    assert.equal(createCalls.length, 1);
    assert.equal(createCalls[0].apiFeature, UpiApiFeatureEnum.COLLECT_PAYMENT);
    assert.equal(createCalls[0].apiSubFeature, UpiApiSubFeatureEnum.COLLECT);
    assert.equal(createCalls[0].collectStatus, 'APPROVED');
    assert.equal(createCalls[0].paymentType, 'P2M');
    assert.equal(createCalls[0].txnDirection, 'OUTWARD');
    assert.equal(createCalls[0].payerVpa, 'payer@upi');
    assert.equal(createCalls[0].payeeVpa, 'payee@upi');
    assert.equal(createCalls[0].mandateUmn, 'UMN001');
    assert.equal(createCalls[0].adjRemarks, 'Resolved');
  });

  test('classifies collect, mandate, lite, partner bank, and first transaction helper branches', async (): Promise<void> => {
    const serviceInternals = UpiTransactionService as unknown as {
      getCollectStatus: (url: string, response: Partial<UpiActionWebhookPayloadType>) => string;
      getMandateStage: (url: string, response: Partial<UpiActionWebhookPayloadType>) => string;
      getAccountLinkingStatus: (accountType: string) => string;
      getLiteSubType: (response: Partial<UpiActionWebhookPayloadType>) => string;
      getPartnerBank: (response: { ifsc: string }) => string;
      getIsFirstUpiPaymentTransaction: (
        novioCode: string,
        response: Partial<UpiActionWebhookPayloadType>,
      ) => Promise<boolean>;
      getIsFirstNovioCreditTransaction: (
        novioCode: string,
        response: Partial<UpiActionWebhookPayloadType>,
      ) => Promise<boolean>;
    };

    assert.equal(
      serviceInternals.getCollectStatus(UpiUrlTypeEnum.COLLECT, {
        api: UpiWebhookLogApiTypeEnum.REQ_AUTH_DETAILS,
      }),
      'RECEIVED',
    );
    assert.equal(
      serviceInternals.getCollectStatus(UpiUrlTypeEnum.PAYMENT_CONFIRMATION, {
        api: UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
        subType: UpiTransactionSubTypeEnum.DEBIT,
        result: UpiWebhookLogStatusEnum.SUCCESS,
      }),
      'APPROVED',
    );
    assert.equal(
      serviceInternals.getCollectStatus(UpiUrlTypeEnum.PAYMENT_CONFIRMATION, {
        api: UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
        result: UpiWebhookLogStatusEnum.FAILURE,
      }),
      'REJECTED',
    );
    assert.equal(
      serviceInternals.getCollectStatus(UpiUrlTypeEnum.PAYMENT_CONFIRMATION, {
        expiryTime: DateTime.now().minus({ minutes: 1 }).toISO() ?? undefined,
      }),
      'EXPIRED',
    );
    assert.equal(serviceInternals.getCollectStatus(UpiUrlTypeEnum.PAYMENT_CONFIRMATION, {}), 'UNKNOWN');

    assert.equal(serviceInternals.getMandateStage(UpiUrlTypeEnum.APPROVE_MANDATE, {}), 'Step 1: PIN Auth');
    assert.equal(serviceInternals.getMandateStage(UpiUrlTypeEnum.MANDATE_CONFIRMATION, {}), 'Step 2: NPCI Confirmed');
    assert.equal(
      serviceInternals.getMandateStage(UpiUrlTypeEnum.RESPONSE_MANDATE, {
        tranType: UpiWebhookLogTransactionTypeEnum.CREATE,
      }),
      'Step 3: Bank Active',
    );
    assert.equal(
      serviceInternals.getMandateStage(UpiUrlTypeEnum.RESPONSE_MANDATE, {
        tranType: UpiWebhookLogTransactionTypeEnum.REVOKE,
      }),
      'Revoked',
    );
    assert.equal(serviceInternals.getMandateStage(UpiUrlTypeEnum.REQ_AUTH_VAL_CUST, {}), 'Pre-Debit Notification');
    assert.equal(serviceInternals.getMandateStage(UpiUrlTypeEnum.COLLECT, {}), 'Unknown');

    assert.equal(serviceInternals.getAccountLinkingStatus('SAVINGS'), 'Bank Account');
    assert.equal(serviceInternals.getAccountLinkingStatus('CREDIT'), 'Credit Card');
    assert.equal(serviceInternals.getAccountLinkingStatus('CURRENT'), 'Current Account');
    assert.equal(serviceInternals.getAccountLinkingStatus('OTHER'), 'Unknown');

    assert.equal(serviceInternals.getLiteSubType({ purpose: '41' }), 'UPI Lite Activation');
    assert.equal(serviceInternals.getLiteSubType({ purpose: '42' }), 'UPI Lite Top-Up');
    assert.equal(serviceInternals.getLiteSubType({ purpose: '43' }), 'UPI Lite deactivated');
    assert.equal(serviceInternals.getLiteSubType({ purpose: '44' }), 'UPI Lite Payment');
    assert.equal(serviceInternals.getLiteSubType({ purpose: '46' }), 'UPI Lite transfer out');
    assert.equal(serviceInternals.getLiteSubType({ purpose: '00' }), 'Unknown');

    assert.equal(serviceInternals.getPartnerBank({ ifsc: 'STCB0001' }), 'SBM');
    assert.equal(serviceInternals.getPartnerBank({ ifsc: 'DCBL0001' }), 'DCB');
    assert.equal(serviceInternals.getPartnerBank({ ifsc: 'HDFC0001' }), 'HDFC');
    assert.equal(serviceInternals.getPartnerBank({ ifsc: 'SBIN0001' }), 'SBI');
    assert.equal(serviceInternals.getPartnerBank({ ifsc: 'ICIC0001' }), 'ICICI');
    assert.equal(serviceInternals.getPartnerBank({ ifsc: 'KKBK0001' }), 'Kotak');
    assert.equal(serviceInternals.getPartnerBank({ ifsc: 'UTIB0001' }), 'Axis');
    assert.equal(serviceInternals.getPartnerBank({ ifsc: 'YESB0001' }), 'Unknown');

    const countValues = [0, 2];
    upiTransactionModelStub.query = (): unknown => {
      const query = {
        where: (): unknown => query,
        pojo: (): unknown => query,
        count: async (): Promise<
          {
            count: number;
          }[]
        > => [{ count: countValues.shift() ?? 1 }],
      };
      return query;
    };
    UpiTransactionService.getCoBrandCard = async (): Promise<string | null> => 'DCB';

    assert.equal(
      await serviceInternals.getIsFirstUpiPaymentTransaction('NOVIO018', {
        api: UpiWebhookLogApiTypeEnum.RESP_PAY,
        subType: UpiTransactionSubTypeEnum.DEBIT,
      }),
      true,
    );
    assert.equal(
      await serviceInternals.getIsFirstNovioCreditTransaction('NOVIO018', {
        api: UpiWebhookLogApiTypeEnum.RESP_PAY,
        payerInfo: {
          name: 'Payer',
          mobilenumber: '9876543210',
          accountnumber: '653097009876',
          vpa: 'payer@upi',
          ifsc: 'DCBL0001',
          accounttype: 'SAVINGS',
          code: '0000',
        },
      }),
      false,
    );
    assert.equal(
      await serviceInternals.getIsFirstUpiPaymentTransaction('NOVIO018', {
        api: UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
        subType: UpiTransactionSubTypeEnum.CREDIT,
      }),
      false,
    );

    UpiTransactionService.getCoBrandCard = async (): Promise<string | null> => null;
    assert.equal(
      await serviceInternals.getIsFirstNovioCreditTransaction('NOVIO018', {
        api: UpiWebhookLogApiTypeEnum.RESP_PAY,
      }),
      false,
    );
  });
});

test.group('UpiService', (group) => {
  const upiWebhookLogStub = UpiWebhookLog as unknown as {
    validateCreate: (values: Record<string, unknown>) => Promise<{ id: string }>;
  };
  const originalWebhookLogCreate = upiWebhookLogStub.validateCreate;
  const originalWebhookSend = webhookProducerStub.send;
  const originalCustomerFindOne = upiCustomerDetailStub.findOne;
  const originalNotificationSend = notificationProducerStub.send;
  const originalGenerateToken = oliveServiceStub.generateToken;
  const originalGetConfigKeys = oliveServiceStub.getconfigKeys;
  const originalGetAppId = oliveServiceStub.getAppId;

  group.each.setup(() => {
    return (): void => {
      upiWebhookLogStub.validateCreate = originalWebhookLogCreate;
      webhookProducerStub.send = originalWebhookSend;
      upiCustomerDetailStub.findOne = originalCustomerFindOne;
      notificationProducerStub.send = originalNotificationSend;
      oliveServiceStub.generateToken = originalGenerateToken;
      oliveServiceStub.getconfigKeys = originalGetConfigKeys;
      oliveServiceStub.getAppId = originalGetAppId;
    };
  });

  test('stores webhook log and publishes webhook queue message', async (): Promise<void> => {
    const producerCalls: UpiWebhookParamsType[] = [];
    upiWebhookLogStub.validateCreate = async (): Promise<{ id: string }> => ({
      id: 'webhook-log-id',
    });
    webhookProducerStub.send = async (options): Promise<void> => {
      producerCalls.push(options);
    };

    const result = await UpiService.consumeWebhook('transaction-3', {
      txnId: 'txn-3',
      data: 'encrypted',
    });

    assert.deepEqual(result, { success: true });
    assert.deepEqual(producerCalls, [{ id: 'webhook-log-id' }]);
  });

  test('builds Olive initiate response from customer and generated token', async (): Promise<void> => {
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => ({
      novioCode: 'NOVIO010',
      mobile: 9876543210,
      email: 'customer@example.com',
      fullName: 'Customer Name',
      deviceInfo: { platform: AppPlatform.ANDROID },
    });
    oliveServiceStub.generateToken = async (): Promise<unknown> => ({
      status: ResponseStatusEnum.SUCCESS,
      request: {
        uniqueCustomerId: 'NOVIO010',
        timestamp: '29-07-2026 10:00:00',
        uniqueTransactionId: 'unique-txn-id',
        merchantChannelId: 'channel-id',
        subMerchantId: 'sub-merchant-id',
        merchantId: 'merchant-id',
        merchantChecksum: 'checksum',
      },
      response: {
        data: {
          merchantMccCode: '6012',
          merchantauthtoken: 'auth-token',
        },
      },
    });
    oliveServiceStub.getconfigKeys = (): Record<string, unknown> => ({ handler: '@nvdcb' });
    oliveServiceStub.getAppId = (): string => 'com.olive.dcb';

    const result = await UpiService.initiate('NOVIO010');

    assert.equal(result.success, true);
    assert.equal(result.data.uniqueCustomerId, 'NOVIO010');
    assert.equal(result.data.mobileNumber, '919876543210');
    assert.equal(result.data.merchantAuthToken, 'auth-token');
    assert.deepEqual(result.data.config, { handler: '@nvdcb', appId: 'com.olive.dcb' });
  });

  test('publishes whitelisted Olive UPI app events to analytics channels', async (): Promise<void> => {
    const notificationCalls: Array<Record<string, unknown>> = [];
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => ({ novioCode: 'NOVIO011' });
    notificationProducerStub.send = async (options): Promise<void> => {
      notificationCalls.push(options);
    };

    const result = await UpiService.OliveUpiEvent('NOVIO011', {
      data: JSON.stringify({ eventName: 'event_post_login_set_upi', source: 'app' }),
    });

    assert.deepEqual(result, { success: true });
    assert.equal(notificationCalls.length, 2);
    assert.deepEqual(
      notificationCalls.map((call) => call.channel).sort(),
      [NotificationChannelEnum.CLEVER_TAP, NotificationChannelEnum.MIX_PANEL].sort(),
    );
  });
});

test.group('QueueService', (group) => {
  type QueueServiceInternals = {
    producers: Array<{ connect: () => Promise<void>; disconnect: () => Promise<void> }>;
    consumers: { connect: () => Promise<void>; disconnect: () => Promise<void> };
  };

  const queueServiceInternals = QueueService as unknown as QueueServiceInternals;
  const originalProducers = queueServiceInternals.producers;
  const originalConsumers = queueServiceInternals.consumers;

  group.each.setup(() => {
    return (): void => {
      queueServiceInternals.producers = originalProducers;
      queueServiceInternals.consumers = originalConsumers;
    };
  });

  test('starts and stops all queue connections', async (): Promise<void> => {
    const calls: string[] = [];
    queueServiceInternals.consumers = {
      connect: async (): Promise<void> => {
        calls.push('consumer-connect');
      },
      disconnect: async (): Promise<void> => {
        calls.push('consumer-disconnect');
      },
    };
    queueServiceInternals.producers = [
      {
        connect: async (): Promise<void> => {
          calls.push('producer-1-connect');
        },
        disconnect: async (): Promise<void> => {
          calls.push('producer-1-disconnect');
        },
      },
      {
        connect: async (): Promise<void> => {
          calls.push('producer-2-connect');
        },
        disconnect: async (): Promise<void> => {
          calls.push('producer-2-disconnect');
        },
      },
    ];

    await QueueService.startQueue();
    await QueueService.stopQueue();

    assert.deepEqual(calls.sort(), [
      'consumer-connect',
      'consumer-disconnect',
      'producer-1-connect',
      'producer-1-disconnect',
      'producer-2-connect',
      'producer-2-disconnect',
    ]);
  });
});
