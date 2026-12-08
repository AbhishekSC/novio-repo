import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import BaseEnhancedModel from '#models/base_enhanced_model';

class TestEnhancedModel extends BaseEnhancedModel {}

class DisableIdEnhancedModel extends BaseEnhancedModel {
  public get disableIdGeneration(): boolean {
    return true;
  }
}

test.group('BaseEnhancedModel', (group) => {
  const originalFind = TestEnhancedModel.find;
  const originalQuery = TestEnhancedModel.query;
  const originalCreate = TestEnhancedModel.create;
  const originalFindOne = TestEnhancedModel.findOne;
  const originalValidateForUpdate = TestEnhancedModel.validateForUpdate;

  group.each.setup(() => {
    return (): void => {
      TestEnhancedModel.find = originalFind;
      TestEnhancedModel.query = originalQuery;
      TestEnhancedModel.create = originalCreate;
      TestEnhancedModel.findOne = originalFindOne;
      TestEnhancedModel.validateForUpdate = originalValidateForUpdate;
    };
  });

  test('generates ids unless id generation is disabled and resolves query column names', async () => {
    const model = new TestEnhancedModel();
    await TestEnhancedModel.generateId(model);

    assert.equal(model.id.length, 20);
    assert.equal(new TestEnhancedModel().generateUniqueId(12).length, 12);
    assert.equal(TestEnhancedModel.columnName('unknown' as never), 'unknown');
    assert.equal(TestEnhancedModel.queryColumn('unknown' as never, 'prefix'), 'prefix.unknown');

    const disabledModel = new DisableIdEnhancedModel();
    await DisableIdEnhancedModel.generateId(disabledModel);
    assert.equal(disabledModel.id, undefined);
  });

  test('destroys existing records and reports missing records', async () => {
    let deleted = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    TestEnhancedModel.find = async (id): Promise<any> => {
      if (id === 'exists') {
        return {
          delete: async () => {
            deleted = true;
          },
        } as never;
      }
      return null;
    };

    assert.equal(await TestEnhancedModel.destroy('exists'), true);
    assert.equal(deleted, true);
    assert.equal(await TestEnhancedModel.destroy('missing'), false);
  });

  test('counts, finds, lists, and deletes records through query helpers', async () => {
    const whereCalls: Array<Record<string, unknown>> = [];
    const deletedIds: string[] = [];
    const models = [
      { id: 'one', delete: async (): Promise<number> => deletedIds.push('one') },
      { id: 'two', delete: async (): Promise<number> => deletedIds.push('two') },
    ];

    TestEnhancedModel.query = (() => {
      let countMode = false;
      const query = {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        pojo: (): any => query,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        count: (): any => {
          countMode = true;
          return query;
        },

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        where: (values: Record<string, unknown>): any => {
          whereCalls.push(values);
          return query;
        },
        first: async (): Promise<{
          id: string;
          delete: () => Promise<number>;
        }> => models[0],
        then: (resolve: (value: unknown) => void): void => resolve(countMode ? [{ count: 2 }] : models),
      };
      return query;
    }) as never;

    assert.equal(await TestEnhancedModel.count({ status: 'active' } as never), 2);
    assert.deepEqual(await TestEnhancedModel.findOne({ status: 'active' } as never), models[0]);
    assert.deepEqual(await TestEnhancedModel.findAll({ status: 'active' } as never), models);
    assert.equal(await TestEnhancedModel.deleteBy({ status: 'active' } as never), 2);
    assert.deepEqual(deletedIds, ['one', 'two']);
    assert.equal(whereCalls.length, 4);
  });

  test('validates create/update wrappers and handles missing update records', async () => {
    const createCalls: Array<Record<string, unknown>> = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    TestEnhancedModel.create = async (values): Promise<any> => {
      createCalls.push(values as Record<string, unknown>);
      return { ...values, id: 'created' } as never;
    };

    const created = await TestEnhancedModel.validateCreate({ name: 'Customer' } as never);
    assert.deepEqual(createCalls, [{ name: 'Customer' }]);
    assert.equal((created as { id: string }).id, 'created');

    const savedRecord = {
      values: {},
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      merge(values: Record<string, unknown>): any {
        this.values = values;
        return this;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async save(): Promise<any> {
        return this;
      },
    };
    TestEnhancedModel.find = (async (id: string) => (id === 'existing' ? savedRecord : null)) as never;

    assert.equal(await TestEnhancedModel.validateUpdate('missing', { name: 'Nope' } as never), null);
    const updated = await TestEnhancedModel.validateUpdate('existing', { name: 'Updated' } as never);
    assert.deepEqual((updated as unknown as typeof savedRecord).values, { name: 'Updated' });
  });

  test('updateOneBy validates with record id before saving matching record', async () => {
    const validateCalls: Array<Record<string, unknown>> = [];
    const record = {
      $getAttribute: (key: string): string | undefined => (key === 'id' ? 'record-id' : undefined),
      values: {},
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      merge(values: Record<string, unknown>): any {
        this.values = values;
        return this;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async save(): Promise<any> {
        return this;
      },
    };

    TestEnhancedModel.findOne = (async (where: { match?: boolean }) => (where.match ? record : null)) as never;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    TestEnhancedModel.validateForUpdate = async (values): Promise<any> => {
      validateCalls.push(values as Record<string, unknown>);
      return { ...values, validated: true } as never;
    };

    assert.equal(await TestEnhancedModel.updateOneBy({ match: false } as never, { name: 'Nope' } as never), null);
    const updated = await TestEnhancedModel.updateOneBy({ match: true } as never, { name: 'Updated' } as never);

    assert.deepEqual(validateCalls, [{ name: 'Updated', id: 'record-id' }]);
    assert.deepEqual((updated as unknown as typeof record).values, {
      name: 'Updated',
      id: 'record-id',
      validated: true,
    });
  });
});
