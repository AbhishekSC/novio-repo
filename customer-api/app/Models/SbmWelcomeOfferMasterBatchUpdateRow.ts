import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class SbmWelcomeOfferMasterBatchUpdateRow extends BaseNumberIdModel {
  public static table = 'tbl_sbm_welcome_offer_master_batch_update_rows';

  @column()
  public logId: number;

  @column()
  public promoCode: string;

  @column()
  public offer: string;

  @column()
  public partnerName: string;

  @column()
  public response: string;

  @column()
  public success: boolean;

  @column()
  public error: boolean;
}
