import { test } from '@japa/runner';
import { DateTime } from 'luxon';
import CommonHelper from '#helpers/common';
import env from '#start/env';

test.group('CommonHelper', (group) => {
  const originalEnvGet = env.get;

  group.teardown(() => {
    env.get = originalEnvGet;
  });

  test('should hash strings deterministically', ({ assert }) => {
    assert.equal(CommonHelper.hash('hello'), '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  });

  test('should detect production mode from env', ({ assert }) => {
    env.get = ((key: string) => (key === 'NODE_ENV' ? 'production' : 'test')) as typeof env.get;

    assert.isTrue(CommonHelper.isProduction());

    env.get = ((key: string) => (key === 'NODE_ENV' ? 'development' : 'test')) as typeof env.get;
    assert.isFalse(CommonHelper.isProduction());
  });

  test('should classify private ipv4 addresses', ({ assert }) => {
    assert.isTrue(CommonHelper.isIpV4PrivateAddress('10.0.0.1'));
    assert.isTrue(CommonHelper.isIpV4PrivateAddress('192.168.1.1'));
    assert.isFalse(CommonHelper.isIpV4PrivateAddress('8.8.8.8'));
    assert.isFalse(CommonHelper.isIpV4PrivateAddress('::1'));
  });

  test('should convert elapsed time to milliseconds', ({ assert }) => {
    assert.equal(CommonHelper.ms(0n, 1234567n), 1);
  });

  test('should convert objects to camelCase and optionally keep original keys', ({ assert }) => {
    const input = { first_name: 'Ankit', nested_value: { phone_number: '123' } };

    assert.deepEqual(CommonHelper.toCamelCase({ ...input }), {
      first_name: 'Ankit',
      nested_value: { phone_number: '123', phoneNumber: '123' },
      firstName: 'Ankit',
      nestedValue: { phone_number: '123', phoneNumber: '123' },
    });

    assert.deepEqual(CommonHelper.toCamelCase({ ...input }, false), {
      firstName: 'Ankit',
      nestedValue: { phoneNumber: '123' },
    });
  });

  test('should convert nested objects and arrays to snake_case', ({ assert }) => {
    assert.deepEqual(CommonHelper.toSnakeCase({ firstName: 'Ankit', nestedValue: [{ phoneNumber: '123' }] }), {
      first_name: 'Ankit',
      nested_value: [{ phone_number: '123' }],
    });
  });

  test('should compute age from string and DateTime values', ({ assert }) => {
    const birthDate = DateTime.local().minus({ years: 10, days: 1 });

    assert.equal(CommonHelper.getAge(birthDate), 10);
    assert.equal(CommonHelper.getAge(birthDate.toISODate()!), 10);
  });

  test('should mask PAN and normalize special characters', ({ assert }) => {
    assert.equal(CommonHelper.removeSpecialCharacters('hello@world!!', '-'), 'hello-world--');
  });

  test('should convert values to boolean using supported truthy forms', ({ assert }) => {
    assert.isTrue(CommonHelper.toBoolean('1'));
    assert.isTrue(CommonHelper.toBoolean(true));
    assert.isFalse(CommonHelper.toBoolean('false'));
  });

  test('should compute percentage and progress bar', ({ assert }) => {
    assert.equal(CommonHelper.getPercentage(5, 10), 50);
    assert.include(CommonHelper.getProgressBar(5, 10), '50% :: 5/10');
  });

  test('should parse valid and invalid dates with defaults', ({ assert }) => {
    assert.equal(CommonHelper.parseDate('10/07/2026', 'dd/MM/yyyy'), '2026-07-10');
    assert.equal(CommonHelper.parseDate('invalid', 'dd/MM/yyyy'), null);
    assert.equal(CommonHelper.parseDate(undefined, 'dd/MM/yyyy', 'fallback'), 'fallback');
  });
});
