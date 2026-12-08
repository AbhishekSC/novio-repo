import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import testUtils from '@adonisjs/core/services/test_utils';
import { AppPlatform } from '#contracts/enums/kafka_topic';
import UpiCustomerDetail from '#models/upi_customer_detail';
import { UpiCustomerDetailsHandler } from '#kafkaHandler/upi_customer_details_handle';

type HandlerPayload = Parameters<UpiCustomerDetailsHandler['process']>[0];

test.group('UpiCustomerDetailsHandler integration', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction());

  test('persists customer details for a new novio code', async (): Promise<void> => {
    const payload = {
      novioCode: 'NOVIO-INTEGRATION-01',
      mobile: 9876543210,
      email: 'integration.customer@example.com',
      deviceInfo: { platform: AppPlatform.IOS },
      cardSummary: {
        sbmStatus: 'CARD_ISSUED',
        sbmCardNumber: '1234',
      },
    };

    const result = await new UpiCustomerDetailsHandler().process(payload as unknown as HandlerPayload);
    const customerDetails = await UpiCustomerDetail.findOne({ novioCode: payload.novioCode });

    assert.equal(result, true);
    assert.ok(customerDetails);
    assert.deepEqual(customerDetails.deviceInfo, payload.deviceInfo);
    assert.deepEqual(customerDetails.cardSummary, payload.cardSummary);
  });

  test('updates existing customer details and keeps previous card summary values', async (): Promise<void> => {
    const existingCustomerDetails = await UpiCustomerDetail.validateCreate({
      novioCode: 'NOVIO-INTEGRATION-02',
      cardSummary: {
        sbmStatus: 'CARD_ISSUED',
        sbmCardNumber: '4321',
      },
    });
    const payload = {
      novioCode: existingCustomerDetails.novioCode,
      cardSummary: {
        dcbStatus: 'CARD_ISSUED',
        dcbCardNumber: '9876',
      },
    };

    const result = await new UpiCustomerDetailsHandler().process(payload as unknown as HandlerPayload);
    const customerDetails = await UpiCustomerDetail.find(existingCustomerDetails.id);

    assert.equal(result, true);
    assert.ok(customerDetails);
    assert.deepEqual(customerDetails.cardSummary, {
      sbmStatus: 'CARD_ISSUED',
      sbmCardNumber: '4321',
      dcbStatus: 'CARD_ISSUED',
      dcbCardNumber: '9876',
    });
  });
});
