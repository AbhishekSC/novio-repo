import { test } from '@japa/runner';
import { ResponseBuilder } from '#helpers/response';

test.group('ResponseBuilder', () => {
  test('should build response with default values', ({ assert }) => {
    const response = new ResponseBuilder().build();

    assert.equal(response.message, '');
    assert.equal(response.status, 200);
    assert.isUndefined(response.data);
    assert.deepEqual(response.metaData, {});
  });

  test('should set message via setMessage', ({ assert }) => {
    const response = new ResponseBuilder().setMessage('Created').build();
    assert.equal(response.message, 'Created');
  });

  test('should set status via setStatus', ({ assert }) => {
    const response = new ResponseBuilder().setStatus(201).build();
    assert.equal(response.status, 201);
  });

  test('should set data via setData', ({ assert }) => {
    const response = new ResponseBuilder<{ id: number }>().setData({ id: 1 }).build();
    assert.deepEqual(response.data, { id: 1 });
  });

  test('should set metaData via setMetaData', ({ assert }) => {
    const response = new ResponseBuilder().setMetaData({ page: 1, limit: 10 }).build();
    assert.deepEqual(response.metaData, { page: 1, limit: 10 });
  });

  test('should support method chaining', ({ assert }) => {
    const response = new ResponseBuilder<string>()
      .setMessage('OK')
      .setStatus(200)
      .setData('payload')
      .setMetaData({ total: 1 })
      .build();

    assert.equal(response.message, 'OK');
    assert.equal(response.status, 200);
    assert.equal(response.data, 'payload');
    assert.deepEqual(response.metaData, { total: 1 });
  });

  test('should merge partial values into response', ({ assert }) => {
    const response = new ResponseBuilder({ message: 'original', status: 200 })
      .merge({ message: 'updated', status: 400 })
      .build();

    assert.equal(response.message, 'updated');
    assert.equal(response.status, 400);
  });

  test('should accept initial partial values in constructor', ({ assert }) => {
    const response = new ResponseBuilder({ message: 'Init', status: 201 }).build();
    assert.equal(response.message, 'Init');
    assert.equal(response.status, 201);
  });

  test('should return a frozen object from build()', ({ assert }) => {
    const response = new ResponseBuilder().setMessage('test').build();
    assert.isTrue(Object.isFrozen(response));
  });

  test('ResponseBuilder.ok() should return status 200 with data and default message', ({ assert }) => {
    const response = ResponseBuilder.ok({ id: 42 });

    assert.equal(response.status, 200);
    assert.equal(response.message, 'Success');
    assert.deepEqual(response.data, { id: 42 });
  });

  test('ResponseBuilder.ok() should accept a custom message', ({ assert }) => {
    const response = ResponseBuilder.ok({ queued: true }, 'Log published successfully');
    assert.equal(response.message, 'Log published successfully');
  });

  test('ResponseBuilder.error() should return correct status and message', ({ assert }) => {
    const response = ResponseBuilder.error(422, 'Validation failed');

    assert.equal(response.status, 422);
    assert.equal(response.message, 'Validation failed');
  });

  test('ResponseBuilder.error() should work for 500 errors', ({ assert }) => {
    const response = ResponseBuilder.error(500, 'Internal server error');
    assert.equal(response.status, 500);
    assert.equal(response.message, 'Internal server error');
  });
});
