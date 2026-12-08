import { schema, rules } from '@ioc:Adonis/Core/Validator';
import ReferralCampaignMaster from 'App/Models/ReferralCampaignMaster';
import Utils from 'App/Utils/Utils';

export default class ReferralCampaignMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string({}, [rules.unique({ table: ReferralCampaignMaster.table, column: 'id' })]),
    campaignName: schema.string(),
    referral1Cash: schema.number(),
    referral2Cash: schema.number(),
    referral3Cash: schema.number(),
    referral4Cash: schema.number(),
    referral5Cash: schema.number(),
    referral6OnwardsCash: schema.number(),
    referral1Coins: schema.number(),
    referral2Coins: schema.number(),
    referral3Coins: schema.number(),
    referral4Coins: schema.number(),
    referral5Coins: schema.number(),
    referral6OnwardsCoins: schema.number(),
    referralCashLessThanMin: schema.number(),
    referralCoinsLessThanMin: schema.number(),
    refereeHeaderBanner: schema.string(),
    referrerHeaderBanner: schema.string(),
    refereeCash: schema.number(),
    refereeCoins: schema.number(),
    startDate: schema.date(),
    endDate: schema.date(),
    isActive: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
