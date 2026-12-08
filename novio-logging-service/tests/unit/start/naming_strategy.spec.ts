import { test } from '@japa/runner';
import { SnakeCaseStrategy } from '#start/naming_strategy';
import { BaseClickhouseModel } from '#models/clickhouse/base_clickhouse_model';
import type { BaseModel } from '@adonisjs/lucid/orm';

// Concrete subclass that relies on BaseClickhouseModel.table getter
// (does NOT override the static `table` property)
class TestLogModel extends BaseClickhouseModel {}

test.group('SnakeCaseStrategy', () => {
  const strategy = new SnakeCaseStrategy();

  test('tableName should prepend tbl_ to the pluralised snake_case model name', ({ assert }) => {
    // TestLogModel → test_log_models → tbl_test_log_models
    const tableName = strategy.tableName(TestLogModel as unknown as typeof BaseModel);
    assert.isString(tableName);
    assert.match(tableName, /^tbl_/);
  });

  test('tableName should produce tbl_test_log_models for TestLogModel', ({ assert }) => {
    const tableName = strategy.tableName(TestLogModel as unknown as typeof BaseModel);
    assert.equal(tableName, 'tbl_test_log_models');
  });

  test('columnName should convert camelCase property to snake_case', ({ assert }) => {
    const col = strategy.columnName(TestLogModel as unknown as typeof BaseModel, 'eventId');
    assert.equal(col, 'event_id');
  });

  test('columnName should handle multi-word camelCase correctly', ({ assert }) => {
    assert.equal(strategy.columnName(TestLogModel as unknown as typeof BaseModel, 'novioCode'), 'novio_code');
    assert.equal(strategy.columnName(TestLogModel as unknown as typeof BaseModel, 'responseTime'), 'response_time');
    assert.equal(strategy.columnName(TestLogModel as unknown as typeof BaseModel, 'errorMessage'), 'error_message');
  });

  test('columnName should leave already-snake_case names unchanged', ({ assert }) => {
    const col = strategy.columnName(TestLogModel as unknown as typeof BaseModel, 'status');
    assert.equal(col, 'status');
  });
});

test.group('BaseClickhouseModel.table getter and columnName', () => {
  test('table getter should invoke SnakeCaseStrategy and return tbl_-prefixed name', ({ assert }) => {
    // TestLogModel.table exercises BaseClickhouseModel.table getter → SnakeCaseStrategy.tableName
    assert.equal(TestLogModel.table, 'tbl_test_log_models');
  });

  test('columnName static method should delegate to SnakeCaseStrategy', ({ assert }) => {
    assert.equal(TestLogModel.columnName('eventId'), 'event_id');
    assert.equal(TestLogModel.columnName('producedAt'), 'produced_at');
    assert.equal(TestLogModel.columnName('ingestedAt'), 'ingested_at');
  });
});
