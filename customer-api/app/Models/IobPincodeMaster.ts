import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class IobPincodeMaster extends BaseNumberIdModel {
  public static table = 'tbl_iob_pincode_masters';

  public get disableIdGeneration(): boolean {
    return true;
  }

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public pincode: string;

  @column()
  public description: string;

  @column()
  public city: string;

  @column()
  public state: string;

  @column()
  public shortState: string;

  @column()
  public iobCityCode: string;

  @column()
  public iobStateCode: string;
}
