import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseStringIdModel from './BaseStringIdModel';
import { CreditCardNetworkEnum } from 'Contracts/enums/CreditCardNetworkEnum';

export default class CreditCardNetwork extends BaseStringIdModel {
  public static table = 'tbl_credit_card_networks';

  @column()
  public id: CreditCardNetworkEnum;

  @column()
  public name: string;

  @column()
  public isActive: boolean;

  @column()
  public image: string;

  @column()
  public order: number;
}
