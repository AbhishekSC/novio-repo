import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class BureauLenderMapping extends BaseNumberIdModel {
  public static table = 'tbl_bureau_lender_mappings';

  @column()
  public bankName: string;

  @column()
  public lenderId: LenderEnum;
}
