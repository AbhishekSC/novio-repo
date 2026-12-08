import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class NotificationTemplate extends BaseNumberIdModel {
  public static table = 'tbl_notification_templates';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column({ prepare: (value: string) => value.toUpperCase() })
  public name: string;

  @column()
  public title: string;

  @column()
  public body: string;

  @column()
  public imageUrl: string;

  @column()
  public isActive: boolean;
}
