import { column } from '@ioc:Adonis/Lucid/Orm';

import BaseStringIdModel from './BaseStringIdModel';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class Lender extends BaseStringIdModel {
  public static table = 'tbl_lenders';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column({ isPrimary: true })
  public id: LenderEnum;

  @column()
  public name: string;

  @column()
  public shortName: string;

  @column()
  public isActive: boolean;

  @column()
  public icon: string;

  @column()
  public logo: string;

  @column()
  public backgroundImage: string;
}
