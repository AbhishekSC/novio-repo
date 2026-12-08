import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import Admin from './Admin';

export default class Comment extends BaseNumberIdModel {
  public static table = 'tbl_comments';

  @column()
  public modelId: number;

  @column()
  public modelName: string;

  @column()
  public adminId: number;

  @belongsTo(() => Admin)
  public admin: BelongsTo<typeof Admin>;

  @column()
  public remark: string;

  @column()
  public meta: Record<string, unknown> | null;
}
