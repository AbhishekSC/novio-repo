import { column } from '@adonisjs/lucid/orm';
import BaseEnhancedModel from './base_enhanced_model.ts';

export default class CustomerDeviceDetail extends BaseEnhancedModel {
  public static readonly table = 'tbl_customer_device_details';

  @column()
  declare novioCode: string;

  @column()
  declare platform: string;

  @column()
  declare token: string;

  @column()
  declare deviceId: string;

  @column()
  declare appVersion: string;

  @column()
  declare osVersion: string;
}
