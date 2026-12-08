import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export type SbmSingularWebhookPayloadType = {
  aifa: string;
  idfv: string;
  sdid: string;
  amount: number;
  app_name: string;
  app_version: string;
  campaign: string;
  campaign_group: string;
  user_id: string;
  city: string;
  click_ip: string;
  click_utc_timestamp: number;
  country: string;
  creative: string;
  currency: string;
  device_brand: string;
  device_model: string;
  event_name: string;
  event_utc_timestamp: number;
  fb_ad_id: number;
  fb_ad_name: string;
  fb_adset_id: number;
  fb_adset_name: string;
  fb_campaign_id: number;
  fb_campaign_name: string;
  install_utc_timestamp: number;
  is_first_event: number;
  is_organic: number;
  is_reengagement: number;
  is_viewthrough: number;
  limit_ad_tracking: number;
  longname: string;
  match_type: string;
  network: string;
  os_version: number;
  partner_campaign: number;
  partner_site: string;
  partner_sub_campaign: number;
  platform: string;
  singular_click_id: string;
  site: string;
  tracker_campaign_id: number;
  tracker_campaign_name: string;
  tracker_creative_id: number;
  tracker_creative_name: string;
  tracker_name: string;
  tracker_publisher_id: string;
  tracker_publisher_site_name: string;
  tracker_sub_campaign_id: string;
  tracker_sub_campaign_name: string;
  tracker_publisher_sub_id: string;
  tracker_publisher_site_id: string;
  utm_campaign: string;
};

export default class SbmSingularWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_sbm_singular_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public payload: SbmSingularWebhookPayloadType;

  @column()
  public customerCode: string;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public retryCount: number;

  @column()
  public remark: string;

  @column()
  public errorDetails: string;
}
