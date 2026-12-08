import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class SbmVisaUser extends BaseNumberIdModel {
  public static table = 'tbl_sbm_visa_users';

  @column()
  public mobile: number;

  @column()
  public email: string;
}
