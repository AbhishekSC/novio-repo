import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { BulletsType, HeaderType } from 'Contracts/enums/EventActionMappingEnum';
import { YesCustomerStatusEnum, YesBankCreditCardSubStatusEnum } from 'Contracts/enums/YesBankEnum';
import Utils from 'App/Utils/Utils';

export default class YesBankStatusActionMapping extends BaseNumberIdModel {
  public static table = 'tbl_yes_bank_status_action_mappings';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public status: YesCustomerStatusEnum;

  @column()
  public subStatus: YesBankCreditCardSubStatusEnum;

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
