import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { BulletsType, HeaderType, ActionType, SecondaryActionType } from 'Contracts/enums/EventActionMappingEnum';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class CustomerEventActionMapping extends BaseNumberIdModel {
  public static table = 'tbl_customer_event_action_mappings';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public lenderId: LenderEnum;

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
  public primaryAction: ActionType;

  @column()
  public secondaryAction: SecondaryActionType;

  @column()
  public infoText: string;
}
