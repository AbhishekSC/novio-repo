import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';

export default class YesBankTransactionCategoryMapping extends BaseNumberIdModel {
  public static table = 'tbl_yes_bank_transaction_category_mappings';

  public get disableAuditLog(): boolean {
    return true;
  }

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }

  @column({ isPrimary: true })
  public id: number;

  @column()
  public code: string;

  @column()
  public description: string;

  @column()
  public type: string;

  @column()
  public icon: string;

  @column.dateTime({ autoCreate: true })
  public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  public updatedAt: DateTime;
}
