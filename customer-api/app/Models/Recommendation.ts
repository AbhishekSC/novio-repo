import { CreditCardSubProductEnum, ProductEnum } from 'Contracts/enums/ProductEnum';
import BaseNumberIdModel from './BaseNumberIdModel';
import { column } from '@ioc:Adonis/Lucid/Orm';
import { NotRecommendedListType } from 'Contracts/types/CreditCard';

export type RecommendationType = {
  creditCardMasterId: string;
  subProductId: CreditCardSubProductEnum;
  productCode: string;
};

export default class Recommendation extends BaseNumberIdModel {
  public static table = 'tbl_recommendations';

  @column()
  public customerId: number;

  @column()
  public productId: ProductEnum;

  @column()
  public recommendation: { list: RecommendationType[] };

  @column()
  public notRecommendedList: NotRecommendedListType;
}
