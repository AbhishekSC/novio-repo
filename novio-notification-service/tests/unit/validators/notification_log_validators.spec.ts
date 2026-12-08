import { test } from '@japa/runner';
import { NotificationLogCreateValidator } from '#validators/models/notification_log_create_validator';
import { NotificationLogUpdateValidator } from '#validators/models/notification_log_update_validator';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { NotificationStatusEnum } from '#contracts/enums/core';

test.group('Notification log validators', () => {
  test('should validate create payload with required fields', async ({ assert }) => {
    const payload = await NotificationLogCreateValidator.validate({
      channel: NotificationChannelEnum.CLEVER_TAP,
      novioCode: 'NOVIO_1',
      status: NotificationStatusEnum.FAILED,
      retryCount: 1,
    });

    assert.equal(payload.channel, NotificationChannelEnum.CLEVER_TAP);
    assert.equal(payload.novioCode, 'NOVIO_1');
    assert.equal(payload.status, NotificationStatusEnum.FAILED);
    assert.equal(payload.retryCount, 1);
  });

  test('should reject create payload when required field is missing', async ({ assert }) => {
    let error: { messages: Array<{ message: string }> } | undefined;

    try {
      await NotificationLogCreateValidator.validate({
        channel: NotificationChannelEnum.CLEVER_TAP,
      });
    } catch (validationError) {
      error = validationError as { messages: Array<{ message: string }> };
    }

    assert.exists(error);
    const validationError = error as { messages: Array<{ message: string }> };
    assert.equal(validationError.messages[0].message, 'The novioCode field is mandatory.');
  });

  test('should validate update payload with optional fields', async ({ assert }) => {
    const payload = await NotificationLogUpdateValidator.validate({
      status: NotificationStatusEnum.SUCCESS,
      responseTime: 200,
      retryCount: 2,
    });

    assert.equal(payload.status, NotificationStatusEnum.SUCCESS);
    assert.equal(payload.responseTime, 200);
    assert.equal(payload.retryCount, 2);
  });

  test('should reject update payload with invalid status', async ({ assert }) => {
    let error: { messages: Array<{ field: string }> } | undefined;

    try {
      await NotificationLogUpdateValidator.validate({
        status: 'UNKNOWN',
      });
    } catch (validationError) {
      error = validationError as { messages: Array<{ field: string }> };
    }

    assert.exists(error);
    const validationError = error as { messages: Array<{ field: string }> };
    assert.equal(validationError.messages[0].field, 'status');
  });
});
