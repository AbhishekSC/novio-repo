import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';
import { type CardSummaryType } from '#types/customer_card_tier';

export default class CustomerCardTierCache extends BaseModel {
  public static readonly table = 'tbl_customer_card_tier_cache';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare customerId: number;

  @column()
  declare novioCode: string;

  @column()
  declare cardSummary: CardSummaryType;

  @column.dateTime()
  declare cardIssuedDate: DateTime | null;

  @column()
  declare userCategory: string | null;

  @column()
  declare accountStatus: string | null;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;
}
