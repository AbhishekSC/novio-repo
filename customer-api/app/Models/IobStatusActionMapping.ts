import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { BulletsType, HeaderType } from 'Contracts/enums/EventActionMappingEnum';
import { IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import Utils from 'App/Utils/Utils';

export default class IobStatusActionMapping extends BaseNumberIdModel {
  public static table = 'tbl_iob_status_action_mappings';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public status: IobStatusEnum;

  @column()
  public subStatus: IobSubStatusEnum;

  @column()
  public step: number;

  @column()
  public header: HeaderType;

  @column()
  public subHeader: HeaderType;

  @column()
  public bullets: BulletsType;

  @column()
  public primaryActionText: string;

  @column()
  public infoText: string;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
