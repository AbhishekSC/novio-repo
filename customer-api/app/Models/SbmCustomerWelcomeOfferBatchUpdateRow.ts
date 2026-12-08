import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class SbmCustomerWelcomeOfferBatchUpdateRow extends BaseNumberIdModel {
  public static table = 'tbl_sbm_customer_welcome_offer_batch_update_rows';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public logId: number;

  @column()
  public promoCode: string;

  @column()
  public offer: string;

  @column()
  public response: string;

  @column()
  public success: boolean;

  @column()
  public error: boolean;
}
