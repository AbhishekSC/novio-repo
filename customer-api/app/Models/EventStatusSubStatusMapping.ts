import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { LenderEnum } from 'Contracts/enums/Lender';
import Utils from 'App/Utils/Utils';
import { SpenseDropOffReasonEnum } from 'Contracts/enums/SbmSpense';

export default class EventStatusSubStatusMapping extends BaseNumberIdModel {
  public static table = 'tbl_event_status_sub_status_mappings';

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
  public dropoffReason: SpenseDropOffReasonEnum | null;

  @column()
  public status: string;

  @column()
  public subStatus: string;

  @column()
  public displaySubStatus: string;

  @column()
  public lenderId: LenderEnum;

  @column()
  public appsFlyerEventName: string;

  @column()
  public cleverTapEventName: string;

  @column()
  public mixPanelEventName: string;

  @column()
  public firebaseEventName: string;

  @column()
  public googleAdsEventName: string;

  @column()
  public isPermanentRejected: boolean;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
