import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import { DateTime } from 'luxon';
import CommonHelper from '#helpers/common';
import { ResponseBuilder } from '#helpers/response';

test.group('ResponseBuilder', () => {
  test('builds and mutates API responses with chainable helpers', () => {
    const response = new ResponseBuilder<{ id: number }>()
      .setMessage('Created')
      .setStatus(201)
      .setData({ id: 1 })
      .setMetaData({ page: 1 })
      .merge({ code: 'CREATED' })
      .build();

    assert.deepEqual(response, {
      message: 'Created',
      status: 201,
      data: { id: 1 },
      metaData: { page: 1 },
      code: 'CREATED',
    });
    assert.deepEqual(ResponseBuilder.ok({ ok: true }), {
      message: 'Success',
      status: 200,
      data: { ok: true },
      metaData: {},
    });
    assert.deepEqual(ResponseBuilder.error(400, 'Bad request'), {
      message: 'Bad request',
      status: 400,
      data: undefined,
      metaData: {},
    });
  });
});

test.group('CommonHelper', () => {
  test('generates ids, hashes, random numbers, and date values', () => {
    assert.equal(CommonHelper.uniqueString(10).length, 10);
    assert.equal(CommonHelper.numberNanoId(8).length, 8);
    assert.equal(CommonHelper.uniqueOliveUpiTransactionId().length, 35);
    assert.equal(CommonHelper.hash('hello'), '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
    assert.ok(CommonHelper.random(1, 3) >= 1);
    assert.equal(CommonHelper.parseDate('29-07-2026', 'dd-MM-yyyy'), '2026-07-29');
    assert.equal(CommonHelper.parseDate('bad-date', 'dd-MM-yyyy', 'fallback'), 'fallback');
    assert.equal(CommonHelper.getAge(DateTime.now().minus({ years: 20 }).toISODate() as string), 20);
  });

  test('transforms case, booleans, strings, and collections', () => {
    assert.deepEqual(CommonHelper.toCamelCase({ first_name: 'A', nested_value: { last_name: 'B' } }, false), {
      firstName: 'A',
      nestedValue: { lastName: 'B' },
    });
    assert.deepEqual(CommonHelper.toSnakeCase({ firstName: 'A', nestedValue: [{ lastName: 'B' }] }), {
      first_name: 'A',
      nested_value: [{ last_name: 'B' }],
    });
    assert.equal(CommonHelper.maskPan('ABCDE1234F'), 'XXXXXX234F');
    assert.equal(CommonHelper.removeSpecialCharacters('a@b#c', '-'), 'a-b-c');
    assert.equal(CommonHelper.toBoolean('true'), true);
    assert.equal(CommonHelper.toBoolean(0), false);
    assert.equal(CommonHelper.getPercentage(25, 100), 25);
    assert.equal(CommonHelper.getProgressBar(50, 100).includes('50% :: 50/100'), true);
    assert.equal(CommonHelper.collectionToString({ a: 1, b: { c: 'd' } }), 'a:, b:c:d, , ');
  });

  test('detects private IPs, empty objects, and valid JSON strings', () => {
    assert.equal(CommonHelper.isIpV4PrivateAddress('127.0.0.1'), true);
    assert.equal(CommonHelper.isIpV4PrivateAddress('8.8.8.8'), false);
    assert.equal(CommonHelper.ms(BigInt(0), BigInt(2_000_000)), 2);
    assert.equal(CommonHelper.isEmptyObject({ a: undefined, b: null, c: '', d: [], e: {} }), true);
    assert.equal(CommonHelper.isEmptyObject({ a: [1] }), false);
    assert.equal(CommonHelper.isValidJSONString('{"a":1}'), true);
    assert.equal(CommonHelper.isValidJSONString('[]'), true);
    assert.equal(CommonHelper.isValidJSONString('bad-json'), false);
  });
});
