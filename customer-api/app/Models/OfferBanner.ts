import { beforeSave, column } from '@ioc:Adonis/Lucid/Orm';
import Env from '@ioc:Adonis/Core/Env';

import { DateTime } from 'luxon';

import BaseNumberIdModel from './BaseNumberIdModel';
import Utils from 'App/Utils/Utils';
import { DashboardSectionEnum } from './DashboardSection';

export default class OfferBanner extends BaseNumberIdModel {
  public static table = 'tbl_offer_banners';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public image: string;

  @column()
  public screen: string;

  @column()
  public target: string;

  @column()
  public targetUrl: string;

  @column()
  public isActive: string;

  @column()
  public type: string;

  @column()
  public section: DashboardSectionEnum;

  @column()
  public meta: Record<string, unknown>;

  @column.dateTime({
    serialize: (value: DateTime) => value.toFormat('dd-MM-yyyy'),
  })
  public startDate: DateTime;

  @column.dateTime({
    serialize: (value: DateTime) => value.toFormat('dd-MM-yyyy'),
  })
  public endDate: DateTime;

  @column()
  public clearCache: boolean;

  @column()
  public order: number;

  @beforeSave()
  public static async setTargetUrl(model: OfferBanner): Promise<void> {
    if (model.targetUrl) {
      if (model.targetUrl.includes('CREDILIO_CUSTOMER_BASE_URL')) {
        model.targetUrl = model.targetUrl.replace('CREDILIO_CUSTOMER_BASE_URL', Env.get('CREDILIO_CUSTOMER_BASE_URL'));
      }
    }
  }

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
