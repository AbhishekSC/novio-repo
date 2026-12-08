import { column } from '@ioc:Adonis/Lucid/Orm';
import { LenderEnum } from 'Contracts/enums/Lender';
import BaseNumberIdModel from './BaseNumberIdModel';
import { ProductEnum } from 'Contracts/enums/ProductEnum';
import {
  ApplicationListGroupEnum,
  CustomerLeadTypeEnum,
  CustomerLinkTypeEnum,
} from 'Contracts/enums/CustomerStatusSubStatusMappingEnum';
import Utils from 'App/Utils/Utils';
import { ApplicationCreatedByEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';

export default class CustomerStatusSubStatusMapping extends BaseNumberIdModel {
  public static table = 'tbl_customer_status_sub_status_mappings';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public lenderId: LenderEnum;

  @column()
  public productId: ProductEnum;

  @column()
  public currentValue: string;

  @column()
  public subStatus: string;

  @column()
  public displayStatus: string;

  @column()
  public nextValue: string;

  @column()
  public applicationListGroup: ApplicationListGroupEnum;

  @column()
  public linkType: CustomerLinkTypeEnum;

  @column()
  public leadType: CustomerLeadTypeEnum;

  @column()
  public isClickable: boolean;

  @column()
  public createdBy: ApplicationCreatedByEnum;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
