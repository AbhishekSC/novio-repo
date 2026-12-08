import { DateTime } from 'luxon';
import { BaseModel, column, beforeCreate } from '@ioc:Adonis/Lucid/Orm';
import Utils from 'App/Utils/Utils';
import BaseEnhancedModel from 'App/Models/BaseEnhancedModel';

export enum AuditOperation {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
}

export default class AuditLog extends BaseModel {
  public static table = 'tbl_audit_logs';

  @column({ isPrimary: true })
  public id: number;

  @column.dateTime({ autoCreate: true })
  public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  public updatedAt: DateTime;

  @column()
  public operation: AuditOperation;

  @column()
  public modelName: string;

  @column()
  public modelId: number | string;

  @column()
  public customerId: number;

  @column()
  public before: Record<string, unknown>;

  @column()
  public after: Record<string, unknown>;

  @beforeCreate()
  public static async generateId(model: BaseEnhancedModel): Promise<void> {
    model.id = Utils.uniqueId();
  }
}
