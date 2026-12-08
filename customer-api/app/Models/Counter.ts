import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class Counter extends BaseNumberIdModel {
  public static table = 'tbl_counters';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public value: number;

  @column()
  public hash: string;

  @column()
  public meta: Record<string, unknown>;
}
