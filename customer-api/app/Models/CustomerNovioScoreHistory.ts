import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { ScoreHistoryType } from 'Contracts/types/NovioScore';

export default class CustomerNovioScoreHistory extends BaseNumberIdModel {
  public static table = 'tbl_customer_novio_score_histories';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public scoreHistory: { data: ScoreHistoryType[] };

  @column()
  public isActive: boolean;

  @column()
  public isAchieved: boolean;

  @column()
  public target: { month: number; year: number; score: number };
}
