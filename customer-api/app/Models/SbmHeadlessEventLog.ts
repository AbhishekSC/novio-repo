import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseStringIdModel from './BaseStringIdModel';
import Utils from 'App/Utils/Utils';

export default class SbmHeadlessEventLog extends BaseStringIdModel {
  public static table = 'tbl_sbm_headless_event_logs';

  public get disableIdGeneration(): boolean {
    return false;
  }

  public generateUniqueId(): string {
    return Utils.uniqueString();
  }

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public eventName: string;

  @column()
  public eventData: Record<string, unknown>;
}
