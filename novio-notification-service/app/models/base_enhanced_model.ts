import { DateTime } from 'luxon';
import { BaseModel, column, beforeCreate } from '@adonisjs/lucid/orm';
import { ModelAttributes } from '@adonisjs/lucid/types/model';
import CommonHelper from '#helpers/common';
import path from 'node:path';
import string from '@adonisjs/core/helpers/string';
import { CountType } from '../../contracts/types/core.ts';
import { SnakeCaseStrategy } from '#start/naming_strategy';

export type BaseEnhancedModelType = typeof BaseEnhancedModel;

type ModelValidationType = 'Create' | 'Update';

export default class BaseEnhancedModel extends BaseModel {
  public static readonly selfAssignPrimaryKey = true;

  public static readonly namingStrategy = new SnakeCaseStrategy();

  @column({ isPrimary: true })
  declare id: string;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;

  public get disableIdGeneration(): boolean {
    return false;
  }

  public generateUniqueId(length = 20): string {
    return CommonHelper.uniqueString(length);
  }

  @beforeCreate()
  public static async generateId(model: BaseEnhancedModel): Promise<void> {
    if (model.disableIdGeneration) {
      return;
    }
    model.id = model.id ?? model.generateUniqueId();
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

  public static async destroy(id: string): Promise<boolean> {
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

  public static async findOne<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    values: Partial<MA>,
  ): Promise<InstanceType<M> | null> {
    return this.query().where(values).first();
  }

  public static async findAll<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private static async getValidator(type: ModelValidationType): Promise<any> {
    try {
      const validatorFileName = string.snakeCase(`${this.name}${type}Validator`);
      const validatorFilePath = path.join(`#validators/models/${validatorFileName}`);
      const validatorName = string.camelCase(`${this.name}${type}Validator`);
      const { [validatorName]: validator } = await import(validatorFilePath);
      return validator;
    } catch (error) {
      if ((error as Error).message.includes('Cannot find module')) {
        return undefined;
      }
      throw error;
    }
  }

  public static async validateForCreate<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    values: Partial<MA>,
  ): Promise<Partial<MA>> {
    const validator = await this.getValidator('Create');
    if (validator) {
      return validator.validate(values) as Promise<Partial<MA>>;
    }
    return values;
  }

  public static async validateForUpdate<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    values: Partial<MA>,
  ): Promise<Partial<MA>> {
    const validator = await this.getValidator('Update');
    if (validator) {
      return validator.validate(values) as Promise<Partial<MA>>;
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
    id: string,
    values: Partial<MA>,
  ): Promise<InstanceType<M> | null> {
    const object = await this.find(id);
    if (object) {
      values = await this.validateForUpdate(values);
      return object.merge(values).save();
    }
    return null;
  }

  public static async updateOneBy<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
    this: M,
    where: Partial<MA>,
    values: Partial<MA>,
  ): Promise<InstanceType<M> | null> {
    const object = await this.findOne(where);
    if (object) {
      values = (await this.validateForUpdate({
        ...values,
        id: object.$getAttribute('id'),
      })) as Partial<MA>;
      return object.merge(values).save();
    }
    return null;
  }
}
