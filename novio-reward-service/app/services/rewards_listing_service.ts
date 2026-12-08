import VoucherCatalogService, { SortType, VoucherCatalogResponseType } from '#services/voucher_catalog_service';
import VoucherPricingService from '#services/voucher_pricing_service';
import RewardsReadService from '#services/rewards_read_service';
import NovioApiClient from '#services/novio_api_client';
import { RewardsCategoryFilterEnum } from '#contracts/enums/vouchers';

const VOUCHER_SAVINGS_DOUBLE_PRECISION_VERSION = '1.9.1';

export type RewardsListingResultType = {
  meta: Record<string, unknown>;
  data: VoucherCatalogResponseType[];
  banners: Record<string, unknown>[];
  coinSummary: {
    icon: string;
    totalCoins: number;
    earnedCoins: number;
    earnedCoinTitle: string;
    promotionalCoins: number;
    totalBalanceTitle: string;
    promotionalCoinTitle: string;
  };
};

// Faithful port of customer-api's RewardsService.getAllRewards()/getAllRewardsV2()
// composition (catalog + listing banners + coin summary) — the catalog
// lookup itself was already migrated (VoucherCatalogService); this adds the
// two pieces that still sat in novio-api on top of it. The listing banners
// are shared CMS content (not rewards-specific), so they're fetched via a
// reverse call rather than ported — same reasoning as the tier-upgrade
// banner bridge. customer.createCustomerTimeline tracking stays in
// novio-api's thin delegate (its own local analytics record, not reward-
// service's concern).
class RewardsListingService {
  public async getRewardsListing(params: {
    customerId: number;
    page: number;
    limit: number;
    appVersion?: string;
    categories?: RewardsCategoryFilterEnum[];
    sorts?: SortType[];
  }): Promise<RewardsListingResultType> {
    const { customerId, page, limit, appVersion, categories, sorts } = params;
    const useV2 = VoucherPricingService.shouldUseVoucherMasterV2(appVersion);

    const [{ meta, data }, banners, balance] = await Promise.all([
      useV2
        ? VoucherCatalogService.listV2({ customerId, page, limit, sorts, categories })
        : VoucherCatalogService.list({ customerId, page, limit, sorts, categories }),
      NovioApiClient.getRewardsListingBanners(appVersion),
      RewardsReadService.getCustomerRewardsBalance(customerId),
    ]);

    const formattedData = this.formatVouchersForAppVersion(data, appVersion);

    return {
      meta: { ...meta, categories, sorts },
      data: formattedData,
      banners,
      coinSummary: {
        icon: 'https://cdn.novio.in/static/images/novio-coins-20012026.png',
        totalCoins: balance.coins + balance.promoCoins,
        earnedCoins: balance.coins,
        earnedCoinTitle: 'Earned Coins',
        promotionalCoins: balance.promoCoins,
        totalBalanceTitle: 'Current Balance',
        promotionalCoinTitle: 'Promo Coins',
      },
    };
  }

  // Faithful port of customer-api's Utils.isAppVersionGreaterOrEqualToBaseVersion,
  // used only for this one threshold check (same duplication pattern as
  // voucher_pricing_service.ts/voucher_details_service.ts's own copies).
  private isAppVersionAtLeast(appVersion: string | undefined, baseVersion: string): boolean {
    if (!appVersion) return false;
    const parseVersion = (v: string): number[] => v.split('.').map(Number);
    const [v1, v2, v3] = parseVersion(appVersion);
    const [b1, b2, b3] = parseVersion(baseVersion);
    if (v1 !== b1) return v1 > b1;
    if (v2 !== b2) return v2 > b2;
    return v3 >= b3;
  }

  // Faithful port of RewardsService.formatVouchersForAppVersion — older app
  // versions need savings floored to an integer (pre-decimal-precision UI).
  private formatVouchersForAppVersion(
    vouchers: VoucherCatalogResponseType[],
    appVersion?: string,
  ): VoucherCatalogResponseType[] {
    const shouldTypecastToInteger = !this.isAppVersionAtLeast(appVersion, VOUCHER_SAVINGS_DOUBLE_PRECISION_VERSION);

    if (!shouldTypecastToInteger) {
      return vouchers;
    }

    return vouchers.map((voucher) => ({
      ...voucher,
      savings: typeof voucher.savings === 'number' ? Math.floor(voucher.savings) : voucher.savings,
    }));
  }
}

export default new RewardsListingService();
