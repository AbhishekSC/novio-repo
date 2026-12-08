import { test } from '@japa/runner';
import vine from '@vinejs/vine';
import { DateTime } from 'luxon';
import '#start/vine';

test.group('Vine macros', () => {
  test('should validate pan macro with default options', async ({ assert }) => {
    const schema = vine.object({
      pan: vine.string().pan(),
    });
    const validator = vine.compile(schema);

    const validPayload = await validator.validate({ pan: 'ABCPD1234F' });
    assert.equal(validPayload.pan, 'ABCPD1234F');

    await assert.rejects(() => validator.validate({ pan: 'INVALID' }));
  });

  test('should validate phone macro with default and custom options', async ({ assert }) => {
    const schema = vine.object({
      strictPhone: vine.number().phone(),
      relaxedPhone: vine.number().phone({ allowDummyMobile: true }),
    });
    const validator = vine.compile(schema);

    await assert.rejects(() =>
      validator.validate({
        strictPhone: 1000000000,
        relaxedPhone: 1000000000,
      }),
    );

    const relaxedSchema = vine.object({
      phone: vine.number().phone({ allowDummyMobile: true }),
    });
    const relaxedValidator = vine.compile(relaxedSchema);
    const payload = await relaxedValidator.validate({ phone: 1000000000 });
    assert.equal(payload.phone, 1000000000);
  });

  test('should validate dateTime macro constraints', async ({ assert }) => {
    const futureSchema = vine.object({
      date: vine.any().dateTime({ afterNow: true }),
    });
    const futureValidator = vine.compile(futureSchema);

    const payload = await futureValidator.validate({
      date: DateTime.now().plus({ minutes: 1 }),
    });
    assert.isTrue(DateTime.isDateTime(payload.date));

    await assert.rejects(() =>
      futureValidator.validate({
        date: DateTime.now().minus({ minutes: 1 }),
      }),
    );
  });
});
