import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import OfferBanner from 'App/Models/OfferBanner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { DashboardSectionEnum } from 'App/Models/DashboardSection';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';

// Third incoming call from novio-reward-service -> customer-api, for the
// rewards-catalog-listing composition migration: OfferBanner is shared,
// cross-product CMS content (Fixed Deposit and Personal Loan screens use
// the same table/service too), so it stays here — reward-service calls this
// endpoint for just the REWARDS_LISTING slice rather than that system
// being migrated, same reasoning as the tier-upgrade-banner bridge.
export default class RewardServiceListingBannersController {
  public async show({ request, response }: HttpContextContract): Promise<void> {
    const appVersion = request.qs().appVersion as string | undefined;

    const isBannerEligibleByAppVersion = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.REWARDS_LISTING_BANNER_ROLLOUT_APP_VERSION,
    );

    if (!isBannerEligibleByAppVersion) {
      response.status(200).send([]);
      return;
    }

    const today = DateTime.local().toString();

    const banners = await OfferBanner.query()
      .where({ screen: CustomerScreenEnum.REWARDS_LISTING, section: DashboardSectionEnum.REWARDS, is_active: true })
      .andWhere('startDate', '<=', today)
      .andWhere('endDate', '>=', today);

    response.status(200).send(banners);
  }
}
