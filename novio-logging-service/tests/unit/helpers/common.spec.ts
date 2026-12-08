import { test } from '@japa/runner';
import CommonHelper from '#helpers/common';
import env from '#start/env';

test.group('CommonHelper', (group) => {
  const originalEnvGet = env.get;

  group.teardown(() => {
    env.get = originalEnvGet;
  });

  test('should generate unique string with default length of 16', ({ assert }) => {
    const result = CommonHelper.uniqueString();
    assert.equal(result.length, 16);
    assert.match(result, /^[0-9A-Za-z]+$/);
  });

  test('should generate unique string with custom length', ({ assert }) => {
    const result = CommonHelper.uniqueString(32);
    assert.equal(result.length, 32);
  });

  test('should generate two distinct unique strings', ({ assert }) => {
    assert.notEqual(CommonHelper.uniqueString(), CommonHelper.uniqueString());
  });

  test('should detect production mode from env', ({ assert }) => {
    env.get = ((key: string) => (key === 'NODE_ENV' ? 'production' : 'test')) as typeof env.get;
    assert.isTrue(CommonHelper.isProduction());

    env.get = ((key: string) => (key === 'NODE_ENV' ? 'development' : 'test')) as typeof env.get;
    assert.isFalse(CommonHelper.isProduction());
  });

  test('should return false for production check in test environment', ({ assert }) => {
    env.get = ((key: string) => (key === 'NODE_ENV' ? 'test' : '')) as typeof env.get;
    assert.isFalse(CommonHelper.isProduction());
  });

  test('should classify private IPv4 addresses correctly', ({ assert }) => {
    assert.isTrue(CommonHelper.isIpV4PrivateAddress('10.0.0.1'));
    assert.isTrue(CommonHelper.isIpV4PrivateAddress('10.255.255.255'));
    assert.isTrue(CommonHelper.isIpV4PrivateAddress('172.16.0.1'));
    assert.isTrue(CommonHelper.isIpV4PrivateAddress('172.31.255.255'));
    assert.isTrue(CommonHelper.isIpV4PrivateAddress('192.168.0.1'));
    assert.isTrue(CommonHelper.isIpV4PrivateAddress('192.168.1.100'));
    assert.isTrue(CommonHelper.isIpV4PrivateAddress('127.0.0.1'));
  });

  test('should classify public IPv4 addresses as non-private', ({ assert }) => {
    assert.isFalse(CommonHelper.isIpV4PrivateAddress('8.8.8.8'));
    assert.isFalse(CommonHelper.isIpV4PrivateAddress('1.1.1.1'));
    assert.isFalse(CommonHelper.isIpV4PrivateAddress('203.0.113.5'));
  });

  test('should return false for IPv6 addresses', ({ assert }) => {
    assert.isFalse(CommonHelper.isIpV4PrivateAddress('::1'));
    assert.isFalse(CommonHelper.isIpV4PrivateAddress('2001:db8::1'));
  });

  test('should convert flat camelCase object to snake_case', ({ assert }) => {
    assert.deepEqual(CommonHelper.toSnakeCase({ firstName: 'John', lastName: 'Doe' }), {
      first_name: 'John',
      last_name: 'Doe',
    });
  });

  test('should convert nested camelCase object to snake_case', ({ assert }) => {
    assert.deepEqual(CommonHelper.toSnakeCase({ novioCode: 'ABC', requestData: { responseTime: 100 } }), {
      novio_code: 'ABC',
      request_data: { response_time: 100 },
    });
  });

  test('should convert arrays inside objects to snake_case', ({ assert }) => {
    assert.deepEqual(CommonHelper.toSnakeCase({ logItems: [{ eventId: '1' }, { eventId: '2' }] }), {
      log_items: [{ event_id: '1' }, { event_id: '2' }],
    });
  });

  test('should return primitives unchanged in toSnakeCase', ({ assert }) => {
    assert.equal(CommonHelper.toSnakeCase('hello'), 'hello');
    assert.equal(CommonHelper.toSnakeCase(42), 42);
    assert.isNull(CommonHelper.toSnakeCase(null));
  });

  test('should resolve delay after specified milliseconds', async ({ assert }) => {
    const start = Date.now();
    await CommonHelper.delay(50);
    const elapsed = Date.now() - start;
    assert.isAbove(elapsed, 40);
  });
});
