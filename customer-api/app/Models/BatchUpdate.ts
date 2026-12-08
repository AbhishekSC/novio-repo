import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import Document from './Document';
import Admin from './Admin';
import Customer from './Customer';
import { LenderMisBatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class BatchUpdate extends BaseNumberIdModel {
  public static table = 'tbl_batch_updates';

  @column()
  public documentId: number;

  @belongsTo(() => Document)
  public document: BelongsTo<typeof Document>;

  @column()
  public adminId: number;

  @belongsTo(() => Customer, {
    localKey: 'id',
    foreignKey: 'adminId',
  })
  public admin: BelongsTo<typeof Customer>;

  @belongsTo(() => Admin, {
    localKey: 'id',
    foreignKey: 'adminId',
  })
  public adminProfile: BelongsTo<typeof Admin>;

  @column()
  public type: LenderMisBatchUpdateTypeEnum;

  @column()
  public lenderId: LenderEnum;

  @column()
  public totalCount: number;

  @column()
  public successCount: number;

  @column()
  public errorCount: number;

  @column()
  public isComplete: boolean;
}
