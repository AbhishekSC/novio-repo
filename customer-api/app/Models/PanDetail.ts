import BaseNumberIdModel from './BaseNumberIdModel';
import { column } from '@ioc:Adonis/Lucid/Orm';
import { SignzyResponse } from 'App/Libraries/Signzy/Base';

export default class PanDetail extends BaseNumberIdModel {
  public static table = 'tbl_pan_details';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public pan: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public identityResponse: any;

  @column()
  public panResponse: SignzyResponse;
}
