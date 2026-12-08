import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import PromotionalCoinQueueLog from './PromotionalCoinQueueLog';

export default class PromotionalCoinUpdateRow extends BaseNumberIdModel {
  public static table = 'tbl_promotional_coin_update_rows';

  @column()
  public logId: number;

  @belongsTo(() => PromotionalCoinQueueLog, {
    localKey: 'id',
    foreignKey: 'logId',
  })
  public log: BelongsTo<typeof PromotionalCoinQueueLog>;

  @column()
  public source: string;

  @column()
  public customerCode: string;

  @column()
  public mobileNumber: string;

  @column()
  public rewardPoints: string;

  @column()
  public endDate: string;

  @column()
  public displayMessage: string;

  @column()
  public success: boolean;

  @column()
  public error: boolean;

  @column()
  public response: string;

  @column()
  public awaitingRewardServiceAck: boolean;
}
