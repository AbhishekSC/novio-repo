import { test } from '@japa/runner';
import BaseEnhancedModel from '#models/base_enhanced_model';
import NotificationLog from '#models/notification_log';

class TestModel extends BaseEnhancedModel {}

class DisabledIdModel extends BaseEnhancedModel {
  public get disableIdGeneration(): boolean {
    return true;
  }
}

test.group('BaseEnhancedModel', (group) => {
  const originalFind = TestModel.find;
  const originalCreate = TestModel.create;
  const originalFindOne = TestModel.findOne;
  const originalValidateForCreate = TestModel.validateForCreate;
  const originalValidateForUpdate = TestModel.validateForUpdate;

  group.teardown(() => {
    TestModel.find = originalFind;
    TestModel.create = originalCreate;
    TestModel.findOne = originalFindOne;
    TestModel.validateForCreate = originalValidateForCreate;
    TestModel.validateForUpdate = originalValidateForUpdate;
  });

  test('should generate id when missing and not disabled', async ({ assert }) => {
    const model = new TestModel();
    model.generateUniqueId = (): string => 'GENERATED_ID';

    await TestModel.generateId(model);

    assert.equal(model.id, 'GENERATED_ID');
  });

  test('should skip id generation when disabled', async ({ assert }) => {
    const model = new DisabledIdModel();
    model.generateUniqueId = (): string => 'GENERATED_ID';

    await DisabledIdModel.generateId(model);

    assert.isUndefined(model.id);
  });

  test('should resolve model column names and query columns', ({ assert }) => {
    assert.equal(NotificationLog.columnName('retryCount'), 'retry_count');
    assert.equal(NotificationLog.queryColumn('retryCount'), 'tbl_notification_logs.retry_count');
  });

  test('should delete model when destroy finds a record', async ({ assert }) => {
    let deleted = false;

    TestModel.find = (async () => {
      return {
        async delete() {
          deleted = true;
        },
      } as never;
    }) as typeof TestModel.find;

    const result = await TestModel.destroy('MODEL_1');

    assert.isTrue(result);
    assert.isTrue(deleted);
  });

  test('should return false when destroy cannot find a record', async ({ assert }) => {
    TestModel.find = (async () => null) as typeof TestModel.find;

    const result = await TestModel.destroy('MODEL_2');

    assert.isFalse(result);
  });

  test('should validate and create a record', async ({ assert }) => {
    let createdValues: Record<string, unknown> | undefined;

    TestModel.validateForCreate = (async (values: Record<string, unknown>) => {
      return { ...values, normalized: true };
    }) as typeof TestModel.validateForCreate;
    TestModel.create = (async (values: Record<string, unknown>) => {
      createdValues = values;
      return values as never;
    }) as typeof TestModel.create;

    await TestModel.validateCreate({ name: 'demo' } as never);

    assert.deepEqual(createdValues, { name: 'demo', normalized: true });
  });

  test('should validate and update an existing record', async ({ assert }) => {
    let mergedValues: Record<string, unknown> | undefined;

    TestModel.find = (async () => {
      return {
        merge(values: Record<string, unknown>): { save(): Promise<Record<string, unknown>> } {
          mergedValues = values;
          return {
            async save(): Promise<Record<string, unknown>> {
              return { id: 'MODEL_3', ...values };
            },
          };
        },
      } as never;
    }) as typeof TestModel.find;
    TestModel.validateForUpdate = (async (values: Record<string, unknown>) => {
      return { ...values, normalized: true };
    }) as typeof TestModel.validateForUpdate;

    const result = await TestModel.validateUpdate('MODEL_3', { status: 'ACTIVE' } as never);

    assert.deepEqual(mergedValues, { status: 'ACTIVE', normalized: true });
    assert.deepEqual(result, { id: 'MODEL_3', status: 'ACTIVE', normalized: true });
  });

  test('should return null when validateUpdate cannot find a record', async ({ assert }) => {
    TestModel.find = (async () => null) as typeof TestModel.find;

    const result = await TestModel.validateUpdate('MODEL_4', { status: 'ACTIVE' } as never);

    assert.isNull(result);
  });

  test('should include record id when updating one by criteria', async ({ assert }) => {
    let validatedValues: Record<string, unknown> | undefined;

    TestModel.findOne = (async () => {
      return {
        $getAttribute(attribute: string): string | undefined {
          return attribute === 'id' ? 'MODEL_5' : undefined;
        },
        merge(values: Record<string, unknown>): { save(): Promise<Record<string, unknown>> } {
          return {
            async save(): Promise<Record<string, unknown>> {
              return { id: 'MODEL_5', ...values };
            },
          };
        },
      } as never;
    }) as typeof TestModel.findOne;
    TestModel.validateForUpdate = (async (values: Record<string, unknown>) => {
      validatedValues = values;
      return values;
    }) as typeof TestModel.validateForUpdate;

    const result = await TestModel.updateOneBy({ email: 'user@example.com' } as never, { status: 'ACTIVE' } as never);

    assert.deepEqual(validatedValues, { status: 'ACTIVE', id: 'MODEL_5' });
    assert.deepEqual(result, { id: 'MODEL_5', status: 'ACTIVE' });
  });
});
