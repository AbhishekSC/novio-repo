import { column } from '@adonisjs/lucid/orm';
import BaseEnhancedModel from './base_enhanced_model.ts';
import { AppPlatform } from '#contracts/enums/kafka_topic';
import { UpiStatusEnum } from '#contracts/enums/upi';

export type DeviceInfoType = {
  platform: AppPlatform;
};

export type CardSummaryType = Partial<{
  sbmStatus: string;
  sbmCardNumber: string;
  dcbStatus: string;
  dcbCardNumber: string;
  iobStatus: string;
  iobCardNumber: string;
  yesBankStatus: string;
  yesBankCardNumber: string;
}>;

export default class UpiCustomerDetail extends BaseEnhancedModel {
  public static readonly table = 'tbl_upi_customer_details';

  @column()
  declare novioCode: string;

  @column()
  declare mobile: number;

  @column()
  declare deviceInfo: DeviceInfoType;

  @column()
  declare cardSummary: CardSummaryType;

  @column()
  declare upiStatus: UpiStatusEnum;

  @column()
  declare fullName: string;
}
