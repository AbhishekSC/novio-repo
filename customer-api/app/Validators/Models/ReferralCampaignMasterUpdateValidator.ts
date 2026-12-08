import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class ReferralCampaignMasterUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    referral1Cash: schema.number.optional(),
    referral2Cash: schema.number.optional(),
    referral3Cash: schema.number.optional(),
    referral4Cash: schema.number.optional(),
    referral5Cash: schema.number.optional(),
    referral6OnwardsCash: schema.number.optional(),
    referral1Coins: schema.number.optional(),
    referral2Coins: schema.number.optional(),
    referral3Coins: schema.number.optional(),
    referral4Coins: schema.number.optional(),
    referral5Coins: schema.number.optional(),
    referral6OnwardsCoins: schema.number.optional(),
    referralCashLessThanMin: schema.number.optional(),
    referralCoinsLessThanMin: schema.number.optional(),
    refereeHeaderBanner: schema.string.optional(),
    referrerHeaderBanner: schema.string.optional(),
    refereeCash: schema.number.optional(),
    refereeCoins: schema.number.optional(),
    startDate: schema.date.optional(),
    endDate: schema.date.optional(),
    isActive: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
