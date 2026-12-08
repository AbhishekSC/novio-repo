import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseStringIdModel from './BaseStringIdModel';
import { LenderMasterTypeEnum } from 'Contracts/enums/LenderMaster';

export default class LenderMaster extends BaseStringIdModel {
  public static table = 'tbl_lender_masters';

  public get disableIdGeneration(): boolean {
    return true;
  }

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public type: LenderMasterTypeEnum;

  @column()
  public name: string;

  @column()
  public value: string;

  @column()
  public code: string;

  @column()
  public order: number;
}
