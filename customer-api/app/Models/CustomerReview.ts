import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import Customer from './Customer';

export enum ReviewEntityNameEnum {
  VALUE_PACK = 'VALUE_PACK',
}

export default class CustomerReview extends BaseNumberIdModel {
  public static table = 'tbl_customer_reviews';

  @column()
  public customerId: number;

  @column()
  public entityName: ReviewEntityNameEnum;

  @column()
  public entityId: string;

  @column()
  public rating: number;

  @column()
  public comment: string;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;
}
