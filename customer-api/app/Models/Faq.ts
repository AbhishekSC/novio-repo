import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import Utils from 'App/Utils/Utils';

export enum FaqEntityNameEnum {
  VALUE_PACK = 'VALUE_PACK',
  PERSONAL_LOAN = 'PERSONAL_LOAN',
  FIXED_DEPOSIT = 'FIXED_DEPOSIT',
}

export default class Faq extends BaseNumberIdModel {
  public static table = 'tbl_faqs';

  @column()
  public entityName: FaqEntityNameEnum;

  @column()
  public entityId: string;

  @column()
  public question: string;

  @column()
  public answer: string;

  @column()
  public order: number;

  @column()
  public isActive: boolean;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
