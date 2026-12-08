import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class ComplimentaryOfferWebhookPayloadValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    offerDetailId: schema.string(),
    offerDetailType: schema.string(),
    offerDetailBenefit: schema.string(),
    offerDetailStartDate: schema.string(),
    offerDetailEndDate: schema.string(),
    offerDetailLimit: schema.string(),
    offerDetailCampaignName: schema.string(),
    offerDetailValuePackOne: schema.string.optional(),
    offerDetailValuePackTwo: schema.string.optional(),
    offerDetailValuePackThree: schema.string.optional(),
    offerDetailValuePackFour: schema.string.optional(),
    offerDetailValuePackFive: schema.string.optional(),
    dynamicBannerType: schema.string(),
    dynamicBannerImage: schema.string(),
    dynamicBannerScreen: schema.string(),
    dynamicBannerTarget: schema.string(),
    dynamicBannerTargetUrl: schema.string(),
    dynamicBannerStartDate: schema.string(),
    dynamicBannerEndDate: schema.string(),
    dynamicBannerOrder: schema.string(),
    bannerType: schema.string(),
    bannerImage: schema.string(),
    bannerScreen: schema.string(),
    bannerStartDate: schema.string(),
    bannerEndDate: schema.string(),
    bannerOrder: schema.string(),
    process: schema.boolean(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    offerDetailType: 'offerDetailId is required',
    offerDetailId: 'offerDetailType is required',
    offerDetailBenefit: 'offerDetailBenefit is required',
    offerDetailStartDate: 'offerDetailStartDate is required',
    offerDetailEndDate: 'offerDetailEndDate is required',
    offerDetailLimit: 'offerDetailLimit is required',
    offerDetailCampaignName: 'offerDetailCampaignName is required',
    dynamicBannerType: 'dynamicBannerType is required',
    dynamicBannerImage: 'dynamicBannerImage is required',
    dynamicBannerScreen: 'dynamicBannerScreen is required',
    dynamicBannerTarget: 'dynamicBannerTarget is required',
    dynamicBannerTargetUrl: 'dynamicBannerTargetUrl is required',
    dynamicBannerStartDate: 'dynamicBannerStartDate is required',
    dynamicBannerEndDate: 'dynamicBannerEndDate is required',
    dynamicBannerOrder: 'dynamicBannerOrder is required',
    bannerType: 'bannerType is required',
    bannerImage: 'bannerImage is required',
    bannerScreen: 'bannerScreen is required',
    bannerStartDate: 'bannerStartDate is required',
    bannerEndDate: 'bannerEndDate is required',
    bannerOrder: 'bannerOrder is required',
    process: 'process is required',
  };
}
