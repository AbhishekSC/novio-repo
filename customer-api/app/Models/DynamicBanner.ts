import { beforeSave, column } from '@ioc:Adonis/Lucid/Orm';
import Env from '@ioc:Adonis/Core/Env';

import { DateTime } from 'luxon';

import BaseNumberIdModel from './BaseNumberIdModel';

export default class DynamicBanner extends BaseNumberIdModel {
  public static table = 'tbl_dynamic_banners';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public image: string;

  @column()
  public type: string;

  @column()
  public campaignName: string;

  @column()
  public section: string;

  @column()
  public screen: string;

  @column()
  public target: string;

  @column()
  public targetUrl: string;

  @column()
  public isActive: boolean;

  @column()
  public clearCache: boolean;

  @column()
  public meta: Record<string, unknown>;

  @column()
  public order: number;

  @column.dateTime({
    serialize: (value: DateTime) => value.toFormat('dd-MM-yyyy'),
  })
  public startDate: DateTime;

  @column.dateTime({
    serialize: (value: DateTime) => value.toFormat('dd-MM-yyyy'),
  })
  public endDate: DateTime;

  @beforeSave()
  public static async setTargetUrl(model: DynamicBanner): Promise<void> {
    if (model.targetUrl) {
      if (model.targetUrl.includes('CREDILIO_CUSTOMER_BASE_URL')) {
        model.targetUrl = model.targetUrl.replace('CREDILIO_CUSTOMER_BASE_URL', Env.get('CREDILIO_CUSTOMER_BASE_URL'));
      }
    }
  }
}
