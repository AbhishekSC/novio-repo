import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from 'App/Models/BaseNumberIdModel';
import {
  IobStatusEnum,
  IobSubStatusEnum,
  IobWebhookEventCategoryEnum,
  IobWebhookEventNamesEnum,
} from 'Contracts/enums/Iob';
import { IobDecryptedWebhookDataType } from 'Contracts/types/Iob';
import { DateTime } from 'luxon';

export default class CustomerIobWebhookTimeline extends BaseNumberIdModel {
  public static table = 'tbl_customer_iob_webhook_timelines';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public eventName: IobWebhookEventNamesEnum | string | null;

  @column()
  public response: IobDecryptedWebhookDataType;

  @column()
  public status: IobStatusEnum;

  @column()
  public subStatus: IobSubStatusEnum | null;

  @column()
  public eventCategory: IobWebhookEventCategoryEnum;

  @column()
  public eventCreatedAt: DateTime;
}
