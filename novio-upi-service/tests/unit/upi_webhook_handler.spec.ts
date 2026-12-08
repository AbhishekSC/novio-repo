import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import { UpiWebhookHandler } from '#kafkaHandler/upi_webhook_handler';
import UpiWebhookLog from '#models/upi_webhook_log';
import UpiCustomerDetail from '#models/upi_customer_detail';
import UpiTransactionService from '#services/upi_transaction_service';
import UpiTransactionRewardService from '#services/upi_transaction_reward_service';
import FirebaseNotificationService from '#services/firebase_notification_service';
import AnalyticsNotificationService from '#services/analytics_notifcation_service';
import { UpiUrlTypeEnum } from '#contracts/enums/upi';
import type UpiTransaction from '#models/upi_transaction';

const upiWebhookLogStub = UpiWebhookLog as unknown as {
  findOne: (values: Record<string, unknown>) => Promise<unknown>;
  validateUpdate: (id: string, values: Record<string, unknown>) => Promise<unknown>;
};

const upiCustomerDetailStub = UpiCustomerDetail as unknown as {
  findOne: (values: Record<string, unknown>) => Promise<unknown>;
};

const upiTransactionServiceStub = UpiTransactionService as unknown as {
  storeFromWebhookLog: (values: Record<string, unknown>) => Promise<UpiTransaction>;
  storeUpiAccountVpa: (transaction: UpiTransaction) => Promise<void>;
};

test.group('UpiWebhookHandler', (group) => {
  const originalFindOne = upiWebhookLogStub.findOne;
  const originalValidateUpdate = upiWebhookLogStub.validateUpdate;
  const originalCustomerFindOne = upiCustomerDetailStub.findOne;
  const originalStoreFromWebhookLog = upiTransactionServiceStub.storeFromWebhookLog;
  const originalStoreUpiAccountVpa = upiTransactionServiceStub.storeUpiAccountVpa;
  const originalAssignReward = UpiTransactionRewardService.assignReward;
  const originalFirebaseSend = FirebaseNotificationService.sendNotification;
  const originalAnalyticsSend = AnalyticsNotificationService.sendNotification;

  group.each.setup(() => {
    return (): void => {
      upiWebhookLogStub.findOne = originalFindOne;
      upiWebhookLogStub.validateUpdate = originalValidateUpdate;
      upiCustomerDetailStub.findOne = originalCustomerFindOne;
      upiTransactionServiceStub.storeFromWebhookLog = originalStoreFromWebhookLog;
      upiTransactionServiceStub.storeUpiAccountVpa = originalStoreUpiAccountVpa;
      UpiTransactionRewardService.assignReward = originalAssignReward;
      FirebaseNotificationService.sendNotification = originalFirebaseSend;
      AnalyticsNotificationService.sendNotification = originalAnalyticsSend;
    };
  });

  test('marks webhook log with error details from error handler', async () => {
    const updates: Array<{ id: string; values: Record<string, unknown> }> = [];
    upiWebhookLogStub.validateUpdate = async (id, values): Promise<unknown> => {
      updates.push({ id, values });
      return values;
    };

    await new UpiWebhookHandler().errorHandler('failed', { id: 'webhook-id' });

    assert.equal(updates.length, 1);
    assert.equal(updates[0].id, 'webhook-id');
    assert.equal(updates[0].values.error, true);
    assert.equal(updates[0].values.errorDetails, 'failed');
  });

  test('returns false when webhook log is not found', async () => {
    upiWebhookLogStub.findOne = async (): Promise<unknown> => null;

    const result = await new UpiWebhookHandler().process({ id: 'missing-id' });

    assert.equal(result, false);
  });

  test('records an error when encrypted webhook data is missing', async () => {
    const updates: Array<Record<string, unknown>> = [];
    upiWebhookLogStub.findOne = async (): Promise<unknown> => ({
      id: 'webhook-id',
      responseEncrypted: {},
    });
    upiWebhookLogStub.validateUpdate = async (_id, values): Promise<unknown> => {
      updates.push(values);
      return values;
    };

    const result = await new UpiWebhookHandler().process({ id: 'webhook-id' });

    assert.equal(result, false);
    assert.equal(updates[0].error, true);
  });

  test('processes decrypted webhook data and invokes transaction side effects', async () => {
    const sideEffects: string[] = [];
    const updates: Array<Record<string, unknown>> = [];
    const transaction = { id: 'transaction-id', novioCode: 'NOVIO018' } as UpiTransaction;
    const handler = new UpiWebhookHandler();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    handler.decryptAES = (): any =>
      ({
        api: 'RespPay',
        msg: 'SUCCESS',
        rrn: '110000083632',
        code: '00',
        txnId: 'DCB70051e4e420c4b368fe92963a73167',
        amount: '3207.50',
        refUrl: 'https://www.dcb.bank.in',
        result: 'SUCCESS',
        orderId: '6050624213911773217',
        purpose: '00',
        remarks: 'PAY',
        subType: 'DEBIT',
        initmode: '15',
        prodType: 'UPI',
        tranType: 'PAY',
        payeeInfo: {
          vpa: 'more.61840085@hdfcbank',
          code: '5411',
          ifsc: 'HDFC0MERUPI',
          name: 'MORE',
          accounttype: 'CURRENT',
          accountnumber: 'XXXXXXXXXX5992',
        },
        payerInfo: {
          vpa: '9093132808@nvdcb',
          code: '0000',
          ifsc: 'STCB0000011',
          name: 'SHANTA SARKAR',
          accounttype: 'CREDIT',
          mobilenumber: 'XXXXXXX32808',
          accountnumber: '652923XXXXXXXX12',
        },
        partnerCustId: 'NOVIO018',
      }) as never;
    upiWebhookLogStub.findOne = async (): Promise<unknown> => ({
      id: 'webhook-id',
      transactionId: 'transaction-id',
      urlType: UpiUrlTypeEnum.PAYMENT_CONFIRMATION,
      responseEncrypted: { data: 'encrypted-data' },
    });
    upiCustomerDetailStub.findOne = async (): Promise<unknown> => ({ novioCode: 'NOVIO018' });
    upiTransactionServiceStub.storeFromWebhookLog = async (values): Promise<UpiTransaction> => {
      sideEffects.push(`store:${values.novioCode}`);
      return transaction;
    };
    UpiTransactionRewardService.assignReward = async (): Promise<void> => {
      sideEffects.push('reward');
    };
    FirebaseNotificationService.sendNotification = async (): Promise<void> => {
      sideEffects.push('firebase');
    };
    AnalyticsNotificationService.sendNotification = async (): Promise<void> => {
      sideEffects.push('analytics');
    };
    upiTransactionServiceStub.storeUpiAccountVpa = async (): Promise<void> => {
      sideEffects.push('vpa');
    };
    upiWebhookLogStub.validateUpdate = async (_id, values): Promise<unknown> => {
      updates.push(values);
      return values;
    };

    const result = await handler.process({ id: 'webhook-id' });

    assert.equal(result, true);
    assert.deepEqual(sideEffects.sort(), ['analytics', 'firebase', 'reward', 'store:NOVIO018', 'vpa'].sort());
    assert.equal(updates[0].processed, true);
    assert.equal(updates[0].isTransactionProcessed, true);
  });

  test('gets customer details by partner customer id or throws when missing', async () => {
    const handler = new UpiWebhookHandler();
    upiCustomerDetailStub.findOne = async ({ novioCode }): Promise<unknown> =>
      novioCode === 'NOVIO019' ? { novioCode } : null;

    assert.deepEqual(await handler.getCustomerDetails('NOVIO019'), { novioCode: 'NOVIO019' });
    await assert.rejects(() => handler.getCustomerDetails('MISSING'), /Customer details not found/);
  });
});
