import { column } from '@ioc:Adonis/Lucid/Orm';

import Utils from 'App/Utils/Utils';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class SpecialOfferMobileMapping extends BaseNumberIdModel {
  public static table = 'tbl_special_offer_mobile_mappings';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public mobile: number;

  @column()
  public specialOfferId: string;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
