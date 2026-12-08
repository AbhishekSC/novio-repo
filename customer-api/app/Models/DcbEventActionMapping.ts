import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { BulletsType, HeaderType, SecondaryActionType } from 'Contracts/enums/EventActionMappingEnum';
import Utils from 'App/Utils/Utils';

export default class DcbEventActionMapping extends BaseNumberIdModel {
  public static table = 'tbl_dcb_event_action_mappings';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public eventName: string;

  @column()
  public eventCode: string;

  @column()
  public eventType: string;

  @column()
  public eventStatus: string;

  @column()
  public eventMessage: string;

  @column()
  public errorReason: string;

  @column()
  public step: number;

  @column()
  public header: HeaderType;

  @column()
  public subHeader: HeaderType;

  @column()
  public bullets: BulletsType;

  @column()
  public timer: string;

  @column()
  public primaryActionText: string;

  @column()
  public secondaryAction: SecondaryActionType;

  @column()
  public infoText: string;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
