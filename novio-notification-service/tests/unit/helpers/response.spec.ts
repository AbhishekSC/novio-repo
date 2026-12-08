import { test } from '@japa/runner';
import { ResponseBuilder } from '#helpers/response';

test.group('ResponseBuilder', () => {
  test('should build response using chainable setters', ({ assert }) => {
    const response = new ResponseBuilder<{ id: string }>()
      .setMessage('Created')
      .setStatus(201)
      .setData({ id: '1' })
      .setMetaData({ source: 'unit-test' })
      .build();

    assert.deepEqual(response, {
      message: 'Created',
      status: 201,
      data: { id: '1' },
      metaData: { source: 'unit-test' },
    });
  });

  test('should merge partial values and expose immutable build result', ({ assert }) => {
    const response = new ResponseBuilder<{ ok: boolean }>({ message: 'Initial', status: 200 })
      .merge({ message: 'Updated', data: { ok: true }, code: 'OK_200' })
      .build();

    assert.deepEqual(response, {
      code: 'OK_200',
      message: 'Updated',
      status: 200,
      data: { ok: true },
      metaData: {},
    });
    assert.isTrue(Object.isFrozen(response));
    const changed = Reflect.set(response as Record<string, unknown>, 'message', 'Mutated');
    assert.isFalse(changed);
    assert.equal(response.message, 'Updated');
  });

  test('should build static ok and error shortcuts', ({ assert }) => {
    const okResponse = ResponseBuilder.ok({ id: 10 }, 'Everything good');
    const errorResponse = ResponseBuilder.error(404, 'Not found');

    assert.deepEqual(okResponse, {
      message: 'Everything good',
      status: 200,
      data: { id: 10 },
      metaData: {},
    });
    assert.deepEqual(errorResponse, {
      message: 'Not found',
      status: 404,
      data: {},
      metaData: {},
    });
  });
});
