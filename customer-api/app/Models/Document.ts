import { column, computed } from '@ioc:Adonis/Lucid/Orm';
import Env from '@ioc:Adonis/Core/Env';

import BaseNumberIdModel from './BaseNumberIdModel';

export default class Document extends BaseNumberIdModel {
  public static table = 'tbl_documents';

  @column()
  public type: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public fileInfo: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public storeInfo: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public meta: any;

  @column()
  public uploadedBy: number;

  @computed()
  public get url(): string {
    return [Env.get('CDN_BASE_URL'), this.getStoreInfoKey()].join('/');
  }

  @computed()
  public getStoreInfoKey(): string {
    return this.storeInfo.key || this.storeInfo.Key;
  }
}
