import { column, HasOne, hasOne } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from 'App/Models/BaseNumberIdModel';
import Customer from 'App/Models/Customer';
import { SimBindingServiceProviderEnum } from 'Contracts/enums/Sms';

export default class SmsProviderSimBindingWebhook extends BaseNumberIdModel {
  public static table = 'tbl_sms_provider_sim_binding_webhooks';

  @column()
  public mobile: string;

  @column()
  public provider: SimBindingServiceProviderEnum;

  @column()
  public content: string;

  @column()
  public customerId?: number;

  @hasOne(() => Customer)
  public customer: HasOne<typeof Customer>;
}
