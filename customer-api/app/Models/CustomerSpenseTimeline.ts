import { column } from '@ioc:Adonis/Lucid/Orm';

import BaseNumberIdModel from 'App/Models/BaseNumberIdModel';
import {
  CredilioGildStatusEnum,
  CredilioGildSubStatusEnum,
  SpenseEventCategoryEnum,
  SpenseEventNamesEnum,
} from 'Contracts/enums/SbmSpense';
import { SpenseDecryptedDataType } from 'Contracts/types/Spense';
import { DateTime } from 'luxon';

export default class CustomerSpenseTimeline extends BaseNumberIdModel {
  public static table = 'tbl_customer_spense_timelines';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public eventName: SpenseEventNamesEnum | string | null;

  @column()
  public response: SpenseDecryptedDataType;

  @column()
  public status: CredilioGildStatusEnum;

  @column()
  public subStatus: CredilioGildSubStatusEnum | null;

  @column()
  public eventCategory: SpenseEventCategoryEnum;

  @column()
  public isSummaryProcessed: boolean;

  @column()
  public eventCreatedAt: DateTime;
}
