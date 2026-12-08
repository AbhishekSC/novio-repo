import string from '@adonisjs/core/helpers/string';
import app from '@adonisjs/core/services/app';
import type { LucidModel, ModelAttributes } from '@adonisjs/lucid/types/model';
import type { IBaseRepository } from '#repositories/contracts/base_repository';

type ModelValidationType = 'create' | 'update';

export abstract class LucidBaseRepository<M extends InstanceType<LucidModel>> implements IBaseRepository<M> {
  constructor(protected readonly Model: LucidModel) {}

  // ─── Validator loader ─────────────────────────────────────────────────────

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async getValidator(type: ModelValidationType): Promise<any> {
    try {
      const modelName = this.Model.name;
      const fileName = string.snakeCase(`${modelName}_${type}_validator`);
      const exportName = string.camelCase(`${modelName}_${type}_validator`);
      const filePath = app.makePath(`app/validators/models/${fileName}.js`);

      const mod = await import(filePath);
      return mod[exportName] ?? mod.default;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      if (['MODULE_NOT_FOUND', 'ERR_MODULE_NOT_FOUND'].includes(error.code)) {
        return undefined; // no validator file — silently skip
      }
      throw error;
    }
  }

  // ─── Validation helpers ───────────────────────────────────────────────────

  private async validateForCreate(data: Partial<ModelAttributes<M>>): Promise<Partial<ModelAttributes<M>>> {
    const validator = await this.getValidator('create');
    if (validator) {
      return validator.validate(data);
    }
    return data;
  }

  private async validateForUpdate(data: Partial<ModelAttributes<M>>): Promise<Partial<ModelAttributes<M>>> {
    const validator = await this.getValidator('update');
    if (validator) {
      return validator.validate(data);
    }
    return data;
  }

  // ─── CRUD ─────────────────────────────────────────────────────────────────

  async findById(id: string): Promise<M | null> {
    return this.Model.find(id) as Promise<M | null>;
  }

  async findOne(values: Partial<Record<string, unknown>>): Promise<M | null> {
    return this.Model.query().where(values).first() as Promise<M | null>;
  }

  async findAll(values?: Partial<Record<string, unknown>>): Promise<M[]> {
    const query = this.Model.query();
    if (values) {
      query.where(values);
    }
    return query as unknown as Promise<M[]>;
  }

  async create(data: Partial<ModelAttributes<M>>): Promise<M> {
    const validated = await this.validateForCreate(data);
    return this.Model.create(validated) as Promise<M>;
  }

  async update(id: string, data: Partial<ModelAttributes<M>>): Promise<M | null> {
    const instance = (await this.Model.find(id)) as M | null;
    if (!instance) {
      return null;
    }
    const validated = await this.validateForUpdate(data);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (instance as any).merge(validated).save() as Promise<M>;
  }

  async delete(id: string): Promise<boolean> {
    const instance = await this.Model.find(id);
    if (!instance) {
      return false;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (instance as any).delete();
    return true;
  }
}
