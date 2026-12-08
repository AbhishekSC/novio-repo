import { test } from '@japa/runner';
import { DateTime } from 'luxon';
import { pan } from '#start/rules/pan';
import { phone } from '#start/rules/phone';
import { dateTime } from '#start/rules/date_time';

function createFieldContext(): {
  reports: Array<{ message: string; rule: string }>;
  field: { report(message: string, rule: string): void };
} {
  const reports: Array<{ message: string; rule: string }> = [];

  return {
    reports,
    field: {
      report(message: string, rule: string): void {
        reports.push({ message, rule });
      },
    },
  };
}

test.group('Custom rules', () => {
  test('should accept a valid individual PAN when individualOnly is true', async ({ assert }) => {
    const { reports, field } = createFieldContext();

    await pan('ABCPD1234F', { individualOnly: true }, field as never);

    assert.deepEqual(reports, []);
  });

  test('should reject non-individual PAN when individualOnly is true', async ({ assert }) => {
    const { reports, field } = createFieldContext();

    await pan('ABCDD1234F', { individualOnly: true }, field as never);

    assert.deepEqual(reports, [{ message: 'Enter a valid PAN number', rule: 'pan' }]);
  });

  test('should allow dummy mobile number when enabled', async ({ assert }) => {
    const { reports, field } = createFieldContext();

    await phone('1000000000', { allowDummyMobile: true }, field as never);

    assert.deepEqual(reports, []);
  });

  test('should reject invalid mobile number when dummy numbers are disabled', async ({ assert }) => {
    const { reports, field } = createFieldContext();

    await phone('1000000000', { allowDummyMobile: false }, field as never);

    assert.deepEqual(reports, [{ message: 'Enter a valid mobile number', rule: 'phone' }]);
  });

  test('should reject non-DateTime values', async ({ assert }) => {
    const { reports, field } = createFieldContext();

    await dateTime('2026-01-01', {}, field as never);

    assert.deepEqual(reports, [
      {
        message: 'The {{ field }} must be a valid Luxon DateTime object',
        rule: 'dateTime.invalid',
      },
    ]);
  });

  test('should reject past dates when afterNow is required', async ({ assert }) => {
    const { reports, field } = createFieldContext();

    await dateTime(DateTime.now().minus({ day: 1 }), { afterNow: true }, field as never);

    assert.deepEqual(reports, [
      { message: 'The {{ field }} must be a future date and time', rule: 'dateTime.afterNow' },
    ]);
  });

  test('should reject future dates when beforeNow is required', async ({ assert }) => {
    const { reports, field } = createFieldContext();

    await dateTime(DateTime.now().plus({ day: 1 }), { beforeNow: true }, field as never);

    assert.deepEqual(reports, [
      { message: 'The {{ field }} must be a past date and time', rule: 'dateTime.beforeNow' },
    ]);
  });

  test('should accept valid DateTime when rule constraints are satisfied', async ({ assert }) => {
    const { reports, field } = createFieldContext();

    await dateTime(DateTime.now().plus({ minute: 1 }), { afterNow: true }, field as never);

    assert.deepEqual(reports, []);
  });
});
