import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import UpiFeatureRule from '#services/rules/upi_feature';
import {
  UpiApiFeatureEnum,
  UpiApiSubFeatureEnum,
  UpiTransactionSubTypeEnum,
  UpiUrlTypeEnum,
  UpiWebhookLogApiTypeEnum,
  UpiWebhookLogStatusEnum,
  UpiWebhookLogTransactionTypeEnum,
} from '#contracts/enums/upi';
import type { UpiActionWebhookPayloadType } from '#contracts/types/upi';

const resolve = (
  response: Partial<UpiActionWebhookPayloadType>,
  urlType: UpiUrlTypeEnum,
): { apiFeature: UpiApiFeatureEnum; apiSubFeature: UpiApiSubFeatureEnum } => {
  return UpiFeatureRule.resolveApiFeature(response as UpiActionWebhookPayloadType, urlType);
};

test.group('UpiFeatureRule', () => {
  test('resolves successful debit payment confirmations as payment events', () => {
    const feature = resolve(
      {
        api: UpiWebhookLogApiTypeEnum.RESP_PAY,
        result: UpiWebhookLogStatusEnum.SUCCESS,
        subType: UpiTransactionSubTypeEnum.DEBIT,
        purpose: '00',
      },
      UpiUrlTypeEnum.PAYMENT_CONFIRMATION,
    );

    assert.deepEqual(feature, {
      apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
      apiSubFeature: UpiApiSubFeatureEnum.PAYMENTS,
    });
  });

  test('resolves successful credit confirmations as credit payment events', () => {
    const feature = resolve(
      {
        api: UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
        result: UpiWebhookLogStatusEnum.SUCCESS,
        subType: UpiTransactionSubTypeEnum.CREDIT,
        purpose: '00',
      },
      UpiUrlTypeEnum.PAYMENT_CONFIRMATION,
    );

    assert.deepEqual(feature, {
      apiFeature: UpiApiFeatureEnum.CREDIT_PAYMENT,
      apiSubFeature: UpiApiSubFeatureEnum.PAYMENTS,
    });
  });

  test('resolves UPI lite debit purpose codes as lite events', () => {
    const feature = resolve(
      {
        api: UpiWebhookLogApiTypeEnum.RESP_PAY,
        result: UpiWebhookLogStatusEnum.SUCCESS,
        subType: UpiTransactionSubTypeEnum.DEBIT,
        purpose: '44',
      },
      UpiUrlTypeEnum.PAYMENT_CONFIRMATION,
    );

    assert.deepEqual(feature, {
      apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
      apiSubFeature: UpiApiSubFeatureEnum.UPI_LITE,
    });
  });

  test('resolves collect requests and collect payment confirmations', () => {
    assert.deepEqual(
      resolve(
        {
          api: UpiWebhookLogApiTypeEnum.REQ_AUTH_DETAILS,
          tranType: UpiWebhookLogTransactionTypeEnum.COLLECT,
        },
        UpiUrlTypeEnum.COLLECT,
      ),
      {
        apiFeature: UpiApiFeatureEnum.COLLECT_REQUEST,
        apiSubFeature: UpiApiSubFeatureEnum.COLLECT,
      },
    );

    assert.deepEqual(
      resolve(
        {
          api: UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
          result: UpiWebhookLogStatusEnum.SUCCESS,
          subType: UpiTransactionSubTypeEnum.DEBIT,
          tranType: UpiWebhookLogTransactionTypeEnum.COLLECT,
          purpose: '14',
        },
        UpiUrlTypeEnum.PAYMENT_CONFIRMATION,
      ),
      {
        apiFeature: UpiApiFeatureEnum.COLLECT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.COLLECT,
      },
    );
  });

  test('resolves mandate, pre-debit, and complaint webhook features', () => {
    assert.deepEqual(
      resolve(
        {
          api: UpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE,
          result: UpiWebhookLogStatusEnum.SUCCESS,
          tranType: UpiWebhookLogTransactionTypeEnum.CREATE,
          purpose: '14',
        },
        UpiUrlTypeEnum.APPROVE_MANDATE,
      ),
      {
        apiFeature: UpiApiFeatureEnum.MANDATE_CREATED,
        apiSubFeature: UpiApiSubFeatureEnum.MANDATES,
      },
    );

    assert.deepEqual(
      resolve(
        {
          mandateInfo: {
            umn: 'UMN001',
            initiatedBy: 'PAYER',
            mandateType: 'CREATE',
            rulevalue: '1',
            ruletype: 'MAX',
            mandateName: 'Test mandate',
            reccurencePattren: 'MONTHLY',
            validityStart: '2026-07-29',
            validityEnd: '2027-07-29',
            amountrule: 'MAX',
            amountrulevalue: '1000',
            blockfund: 'N',
            sharetopayee: 'Y',
            seqNum: '1',
          },
        },
        UpiUrlTypeEnum.REQ_AUTH_VAL_CUST,
      ),
      {
        apiFeature: UpiApiFeatureEnum.MANDATE_PRE_DEBIT,
        apiSubFeature: UpiApiSubFeatureEnum.MANDATES,
      },
    );

    assert.deepEqual(
      resolve(
        {
          api: UpiWebhookLogApiTypeEnum.RESP_COMPLAINT,
          complaintInfo: {
            adjCode: '00',
            adjFlag: 'SUCCESS',
            adjRemarks: 'Resolved',
            complaintResolved: 'Y',
          },
        },
        UpiUrlTypeEnum.RESPONSE_COMPLAINT,
      ),
      {
        apiFeature: UpiApiFeatureEnum.COMPLAINT_RAISED,
        apiSubFeature: UpiApiSubFeatureEnum.DISPUTES,
      },
    );
  });

  test('returns default feature when no rule matches', () => {
    assert.deepEqual(resolve({ api: 'unknown' }, UpiUrlTypeEnum.PAYMENT_CONFIRMATION), {
      apiFeature: UpiApiFeatureEnum.DEFAULT,
      apiSubFeature: UpiApiSubFeatureEnum.DEFAULT,
    });
  });
});
