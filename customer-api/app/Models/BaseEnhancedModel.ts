import { DateTime } from 'luxon';
import { BaseModel, beforeCreate, beforeDelete, beforeUpdate, column, ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import Utils from 'App/Utils/Utils';

import HttpContext from '@ioc:Adonis/Core/HttpContext';
import AuditLog, { AuditOperation } from 'App/Models/AuditLog';
import { mapKeys } from 'lodash';

import Env from '@ioc:Adonis/Core/Env';
import { CountType } from 'Contracts/types/Core';
import Application from '@ioc:Adonis/Core/Application';
import path from 'path';
import { validator } from '@ioc:Adonis/Core/Validator';

export type BaseEnhancedModelType = typeof BaseEnhancedModel;

type ModelValidationType = 'Create' | 'Update';

export default class BaseEnhancedModel extends BaseModel {
  @column({ isPrimary: true })
  public id: number | string;

  @column.dateTime({ autoCreate: true })
  public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  public updatedAt: DateTime;

  public get disableAuditLog(): boolean {
    return true;
  }

  public get disableAuditLogGlobal(): boolean {
    return Utils.toBoolean(Env.get('DISABLE_AUDIT_LOG'));
  }

  public get disableIdGeneration(): boolean {
    return false;
  }

  public generateUniqueId(): number | string {
    return Utils.uniqueId();
  }

  @beforeCreate()
  public static async generateId(model: BaseEnhancedModel): Promise<void> {
    if (model.disableIdGeneration) {
      return;
    }
    model.id = model.id !== undefined ? model.id : model.generateUniqueId();
  }

  @beforeCreate()
  public static async beforeCreate(model: BaseEnhancedModel): Promise<void> {
    if (model.disableAuditLog || model.disableAuditLogGlobal) {
      return;
    }
    const ctx = HttpContext.get();
    await AuditLog.create({
      operation: AuditOperation.CREATE,
      modelName: model.constructor.name,
      modelId: model.id,
      customerId: ctx && ctx.auth.isLoggedIn ? ctx.auth.user?.id : 0,
      before: {},
      after: await BaseEnhancedModel.mapColumns(model.$attributes, model),
    });
  }

  @beforeUpdate()
  public static async beforeUpdate(model: BaseEnhancedModel): Promise<void> {
    if (model.disableAuditLog || model.disableAuditLogGlobal) {
      return;
    }
    const ctx = HttpContext.get();
    await AuditLog.create({
      operation: AuditOperation.UPDATE,
      modelName: model.constructor.name,
      modelId: model.id,
      customerId: ctx && ctx.auth.isLoggedIn ? ctx.auth.user?.id : 0,
      before: await BaseEnhancedModel.mapColumns(model.$original, model),
      after: await BaseEnhancedModel.mapColumns(model.$attributes, model),
    });
  }

  @beforeDelete()
  public static async beforeDelete(model: BaseEnhancedModel): Promise<void> {
    if (model.disableAuditLog || model.disableAuditLogGlobal) {
      return;
    }
    const ctx = HttpContext.get();
    await AuditLog.create({
      operation: AuditOperation.DELETE,
      modelName: model.constructor.name,
      modelId: model.id,
      customerId: ctx && ctx.auth.isLoggedIn ? ctx.auth.user?.id : 0,
      before: await BaseEnhancedModel.mapColumns(model.$original, model),
      after: {},
    });
  }

  public static async mapColumns(
    data: Record<string, unknown>,
    model: BaseEnhancedModel,
  ): Promise<Record<string, unknown>> {
    const ModelClass = (await import(`./${model.constructor.name}`)).default;
    return mapKeys(data, (_value, key) => {
      return ModelClass.$getColumn(key).columnName;
    });
  }

  public static columnName<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    name: keyof MA,
  ): string {
    return this.$getColumn(name as string)?.columnName || (name as string);
  }

  public static queryColumn<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    name: keyof MA,
    prefix?: string,
  ): string {
    prefix = prefix || this.table;
    return `${prefix}.${this.columnName(name)}`;
  }

  public static async destroy(id: string | number): Promise<boolean> {
    const object = await this.find(id);
    if (object) {
      await object.delete();
      return true;
    }
    return false;
  }

  public static async count<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    values?: Partial<MA>,
  ): Promise<number> {
    const query = this.query().pojo<CountType>().count('*');
    if (values) {
      query.where(values);
    }
    const [{ count }] = await query;
    return count;
  }

  public static async findOneBy<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    values: Partial<MA>,
  ): Promise<InstanceType<M> | null> {
    return this.query().where(values).first();
  }

  public static async findManyBy<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    values: Partial<MA>,
  ): Promise<InstanceType<M>[]> {
    return this.query().where(values);
  }

  public static async deleteBy<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    values: Partial<MA>,
  ): Promise<number> {
    const models = await this.query().where(values);
    for (const model of models) {
      await model.delete();
    }
    return models.length;
  }

  private static getValidatorPath(type: ModelValidationType): string {
    return path.join(Application.appRoot, `app/Validators/Models/${this.name}${type}Validator`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private static async getValidator(type: ModelValidationType): Promise<any> {
    try {
      const { default: validator } = await import(this.getValidatorPath(type));
      return validator;
    } catch (error) {
      if (error.code === 'MODULE_NOT_FOUND') {
        return undefined;
      }
    }
  }

  public static async validateForCreate<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    values: Partial<MA>,
  ): Promise<Partial<MA>> {
    const validatorClass = await this.getValidator('Create');
    if (validatorClass) {
      return validator.validate(new validatorClass(values)) as Promise<Partial<MA>>;
    }
    return values;
  }

  public static async validateForUpdate<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    values: Partial<MA>,
  ): Promise<Partial<MA>> {
    const validatorClass = await this.getValidator('Update');
    if (validatorClass) {
      return validator.validate(new validatorClass(values)) as Promise<Partial<MA>>;
    }
    return values;
  }

  public static async validateCreate<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    values: Partial<MA>,
  ): Promise<InstanceType<M>> {
    values = await this.validateForCreate(values);
    return this.create(values);
  }

  public static async validateUpdate<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    id: string | number,
    values: Partial<MA>,
  ): Promise<InstanceType<M> | null> {
    const object = await this.find(id);
    if (object) {
      values = (await this.validateForUpdate({ ...values, id })) as Partial<MA>;
      return object.merge(values).save();
    }
    return null;
  }

  public static async updateOneBy<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    where: Partial<MA>,
    values: Partial<MA>,
  ): Promise<InstanceType<M> | null> {
    const object = await this.findOneBy(where);
    if (object) {
      values = (await this.validateForUpdate({ ...values, id: object.$getAttribute('id') })) as Partial<MA>;
      return object.merge(values).save();
    }
    return null;
  }
}
