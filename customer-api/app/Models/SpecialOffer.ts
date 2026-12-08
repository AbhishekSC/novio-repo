import { column } from '@ioc:Adonis/Lucid/Orm';

import { DateTime } from 'luxon';

import BaseStringIdModel from './BaseStringIdModel';
import { SpecialOfferBenefitEnum, SpecialOfferTypeEnum } from 'Contracts/enums/SpecialOffer';

export type DealDataType = Partial<{
  valuePacks: { order: number; id: string }[];
}>;

export default class SpecialOffer extends BaseStringIdModel {
  public static table = 'tbl_special_offers';

  @column()
  public type: SpecialOfferTypeEnum;

  @column()
  public benefit: SpecialOfferBenefitEnum;

  @column()
  public offerStatus: string;

  @column()
  public isActive: boolean;

  @column()
  public isCompleted: boolean;

  @column.dateTime({
    serialize: (value: DateTime) => value.toFormat('dd-MM-yyyy'),
  })
  public startDate: DateTime;

  @column.dateTime({
    serialize: (value: DateTime) => value.toFormat('dd-MM-yyyy'),
  })
  public endDate: DateTime;

  @column()
  public limit: number;

  @column()
  public count: number;

  @column()
  public offerData: DealDataType;
}
