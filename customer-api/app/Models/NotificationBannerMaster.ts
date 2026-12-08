import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import { NotificationBannerTypeEnum } from 'Contracts/enums/Banner';
import { LenderEnum } from 'Contracts/enums/Lender';
import BaseStringIdModel from './BaseStringIdModel';
import { DcbCardButtonActionEnum, IobCardButtonActionEnum, SbmCardButtonActionEnum } from 'Contracts/enums/ScreenView';

export type NotificationBannerActionType = {
  ctaText?: string;
  targetUrl?: string;
  screen?: string;
  target?: string;
  mode?: string;
};

export default class NotificationBannerMaster extends BaseStringIdModel {
  public static table = 'tbl_notification_banner_masters';

  @column()
  public heading: string;

  @column()
  public subHeading: string;

  @column()
  public icon: string;

  @column()
  public bannerType: NotificationBannerTypeEnum;

  @column()
  public action: NotificationBannerActionType;

  @column()
  public order: number;

  @column()
  public isActive: boolean;

  @column()
  public expiryDate: DateTime;

  @column()
  public physicalCardActivated: boolean;

  @column()
  public minFdAmount: number;

  @column()
  public isFirstTransactionCompleted: boolean;

  @column()
  public isBillGenerated: boolean;

  @column()
  public isBillPaid: boolean;

  @column()
  public hasDpd: boolean;

  @column()
  public lenderId: LenderEnum;

  @column()
  public simBindingRequired: boolean;

  @column()
  public actionType: SbmCardButtonActionEnum | DcbCardButtonActionEnum | IobCardButtonActionEnum;
}
