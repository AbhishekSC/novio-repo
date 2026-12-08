import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import {
  NovioAdminScreenEnum,
  CustomerSbmSummaryMaskFieldEnum,
  CustomerDetailsMaskFieldEnum,
  CustomerDcbSummaryMaskFieldEnum,
} from 'Contracts/enums/Admin';

export default class NovioAdminMaskLog extends BaseNumberIdModel {
  public static table = 'tbl_novio_admin_mask_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public adminId: number;

  @column()
  public customerId: number;

  @column()
  public screen: NovioAdminScreenEnum;

  @column()
  public fieldName: CustomerDetailsMaskFieldEnum | CustomerSbmSummaryMaskFieldEnum | CustomerDcbSummaryMaskFieldEnum;

  @column()
  public responsePath: string;

  @column()
  public hasAccess: boolean;

  @column()
  public meta: Record<string, unknown>;
}
