import { DateTime } from 'luxon';
import VoucherMaster from '#models/voucher_master';
import RewardsReadService from '#services/rewards_read_service';
import VoucherPricingService, { VoucherPricingTierEnum } from '#services/voucher_pricing_service';
import NovioApiClient, { TierUpgradeBannerType } from '#services/novio_api_client';
import {
  RewardsEligibleStatusEnum,
  RewardsEligibleStatusDisplayValueMapping,
  RewardsEligibleStatusHeaderBanner,
  RewardsCategoryFilterEnum,
  RewardsCategoryFilterMap,
  MAX_COINS_SPENT_IN_CURRENT_MONTH,
  MIN_REQUIRED_PREVIOUS_MONTH_COINS,
} from '#contracts/enums/rewards_eligibility';

const REWARD_COINS_INFO = [
  { coins: 'Promo Coins', description: 'Earned during special promos or limited-time offers.' },
  { coins: 'Earned Coins', description: 'Earned on spend using your novio Credit Card, UPI & Flight Bookings' },
];

// Faithful port of customer-api's Utils.DISCOVERY_USER_STATIC_PROMO_COINS.
const DISCOVERY_USER_STATIC_PROMO_COINS = 1000;

export type WalletDetailsType = {
  customerWallet: {
    customerId: number;
    coins: number;
    promotionalCoins: number;
    currentBalance: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
    isActive: boolean;
  };
  rewardCoinsInfo: typeof REWARD_COINS_INFO;
  headerBanner: string;
  filters: { name: string; value: RewardsCategoryFilterEnum }[];
  haveNovioCard: boolean;
  tierUpgradeBanner: TierUpgradeBannerType | null;
  eligibilityStatus: RewardsEligibleStatusEnum;
};

// Faithful port of customer-api's CustomerWalletService.getCustomerWalletDetails()
// (the wallet/home-screen composition) — balance, voucher categories,
// card/pricing-tier, header banner and eligibility-status logic all now live
// here. Two pieces stay as reverse calls into novio-api rather than being
// re-implemented: the tier-upgrade banner (card-application CTA routing,
// SIM-binding-gated offers — genuinely novio-api-only business logic) and
// analytics firing (CleverTap/Mixpanel SDK credentials live there) — the
// latter is left to novio-api's thin delegate wrapper, which still has the
// eligibilityStatus value returned here to make that decision.
class WalletDetailsService {
  public async getCustomerWalletDetails(
    customerId: number,
    appVersion?: string,
    simBindingSignature?: string,
  ): Promise<WalletDetailsType> {
    const [{ coins, promoCoins }, previousMonth, currentMonthCoinSpent, cardTier] = await Promise.all([
      RewardsReadService.getCustomerRewardsBalance(customerId),
      RewardsReadService.getMonthEarnedCoins(customerId, 'previous'),
      RewardsReadService.getCurrentMonthCoinSpent(customerId),
      VoucherPricingService.getCardTier(customerId),
    ]);
    const previousMonthEarnedCoins = previousMonth.totalEarned;
    const currentBalance = coins + promoCoins;

    const availableVoucherCategories = await VoucherMaster.query()
      .select('category')
      .where('isActive', true)
      .groupBy('category')
      .pojo<{ category: string }>();
    // coins (MIN per category) isn't selectable via groupBy alongside a pojo
    // select cleanly in this ORM the same way the raw SQL original does, so
    // it's fetched in a second pass per category instead — same end result,
    // same eligibility decision below.
    const minCoinsByCategory = new Map<string, number>();
    for (const row of availableVoucherCategories) {
      if (minCoinsByCategory.has(row.category)) continue;
      const cheapest = await VoucherMaster.query()
        .where('category', row.category)
        .andWhere('isActive', true)
        .orderBy('coins', 'asc')
        .first();
      minCoinsByCategory.set(row.category, cheapest?.coins ?? 0);
    }

    const staticVoucherCategory = [RewardsCategoryFilterEnum.ALL];
    let isNotEnoughCoinsAvailable = true;
    const categories: string[] = [];
    for (const [category, minCoins] of minCoinsByCategory.entries()) {
      if (!staticVoucherCategory.includes(RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS) && minCoins <= currentBalance) {
        isNotEnoughCoinsAvailable = false;
        staticVoucherCategory.push(RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS);
      }
      categories.push(category);
    }

    const categoriesFilter = RewardsCategoryFilterMap.filter((filter) =>
      [...staticVoucherCategory, ...categories].includes(filter.value),
    );

    const pricingTier = VoucherPricingService.getCustomerPricingTier(cardTier);

    const tierUpgradeBanner = await NovioApiClient.getTierUpgradeBanner({
      customerId,
      pricingTier,
      appVersion,
      simBindingSignature,
    });

    // Original reads SBM-only cardIssuedDate here (a narrower, possibly
    // unintentional quirk of the pre-migration code) — the cache only
    // exposes one unified cardIssuedDate across all banks, so this is the
    // closest faithful equivalent available without extending the cache
    // schema. Flagged here rather than silently treated as identical.
    const cardIssuedDate = cardTier.cardIssuedDate ? DateTime.fromISO(cardTier.cardIssuedDate) : null;

    const headerBanner = this.getRewardsHeaderBanner({
      currentBalance,
      previousMonthEarnedCoins,
      currentMonthCoinSpent,
      isNotEnoughCoinsAvailable,
      cardIssuedDate,
    });

    const eligibilityStatusCheck = this.getRewardsEligibilityStatusDisplayValue({
      currentBalance,
      previousMonthEarnedCoins,
      currentMonthCoinSpent,
    });

    return {
      customerWallet: {
        customerId,
        coins,
        promotionalCoins: promoCoins,
        currentBalance,
        previousMonthEarnedCoins,
        currentMonthCoinSpent,
        isActive: true,
      },
      rewardCoinsInfo: REWARD_COINS_INFO,
      headerBanner,
      filters: categoriesFilter,
      haveNovioCard: pricingTier !== VoucherPricingTierEnum.NON_CARDED,
      tierUpgradeBanner,
      eligibilityStatus: eligibilityStatusCheck.status,
    };
  }

  // Faithful port of customer-api's CustomerWalletService.getDiscoveryUserWalletDetails
  // — guest users with a static promo-coin balance, no customer identity at all.
  public async getDiscoveryUserWalletDetails(appVersion?: string): Promise<WalletDetailsType> {
    const staticPromoCoins = DISCOVERY_USER_STATIC_PROMO_COINS;

    const availableVoucherCategories = await VoucherMaster.query()
      .select('category')
      .where('isActive', true)
      .groupBy('category')
      .pojo<{ category: string }>();
    const minCoinsByCategory = new Map<string, number>();
    for (const row of availableVoucherCategories) {
      if (minCoinsByCategory.has(row.category)) continue;
      const cheapest = await VoucherMaster.query()
        .where('category', row.category)
        .andWhere('isActive', true)
        .orderBy('coins', 'asc')
        .first();
      minCoinsByCategory.set(row.category, cheapest?.coins ?? 0);
    }

    const staticVoucherCategory = [RewardsCategoryFilterEnum.ALL];
    const categories: string[] = [];
    for (const [category, minCoins] of minCoinsByCategory.entries()) {
      if (!staticVoucherCategory.includes(RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS) && minCoins <= staticPromoCoins) {
        staticVoucherCategory.push(RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS);
      }
      categories.push(category);
    }

    const categoriesFilter = RewardsCategoryFilterMap.filter((filter) =>
      [...staticVoucherCategory, ...categories].includes(filter.value),
    );

    // Discovery users always have eligible status with available coins.
    const headerBanner = RewardsEligibleStatusHeaderBanner[RewardsEligibleStatusEnum.ELIGIBLE];
    const tierUpgradeBanner = await NovioApiClient.getDiscoveryTierUpgradeBanner(appVersion);

    return {
      customerWallet: {
        customerId: 0,
        coins: 0,
        promotionalCoins: staticPromoCoins,
        currentBalance: staticPromoCoins,
        previousMonthEarnedCoins: 0,
        currentMonthCoinSpent: 0,
        isActive: true,
      },
      rewardCoinsInfo: REWARD_COINS_INFO,
      headerBanner,
      filters: categoriesFilter,
      haveNovioCard: false,
      tierUpgradeBanner,
      eligibilityStatus: RewardsEligibleStatusEnum.ELIGIBLE,
    };
  }

  private isCurrentMonthCard(cardIssueDate: DateTime | null): boolean {
    const currentDate = DateTime.now();
    return !cardIssueDate || (cardIssueDate.month === currentDate.month && cardIssueDate.year === currentDate.year);
  }

  private getRewardsHeaderBanner(params: {
    currentBalance: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
    isNotEnoughCoinsAvailable?: boolean;
    cardIssuedDate: DateTime | null;
  }): string {
    const { currentBalance, previousMonthEarnedCoins, currentMonthCoinSpent, isNotEnoughCoinsAvailable, cardIssuedDate } =
      params;
    if (currentBalance === 0 || isNotEnoughCoinsAvailable) {
      return RewardsEligibleStatusHeaderBanner[RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM];
    }
    if (!this.isCurrentMonthCard(cardIssuedDate) && previousMonthEarnedCoins < MIN_REQUIRED_PREVIOUS_MONTH_COINS) {
      return RewardsEligibleStatusHeaderBanner[RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS];
    }
    if (currentMonthCoinSpent > MAX_COINS_SPENT_IN_CURRENT_MONTH) {
      return RewardsEligibleStatusHeaderBanner[RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH];
    }
    return RewardsEligibleStatusHeaderBanner[RewardsEligibleStatusEnum.ELIGIBLE];
  }

  private getRewardsEligibilityStatusDisplayValue(params: {
    currentBalance: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
  }): { status: RewardsEligibleStatusEnum; displayValue: string } {
    const { currentBalance, previousMonthEarnedCoins, currentMonthCoinSpent } = params;
    if (currentBalance === 0) {
      return {
        status: RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM,
        displayValue: RewardsEligibleStatusDisplayValueMapping[RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM],
      };
    }
    if (previousMonthEarnedCoins < MIN_REQUIRED_PREVIOUS_MONTH_COINS) {
      return {
        status: RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS,
        displayValue: RewardsEligibleStatusDisplayValueMapping[RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS],
      };
    }
    if (currentMonthCoinSpent > MAX_COINS_SPENT_IN_CURRENT_MONTH) {
      return {
        status: RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH,
        displayValue: RewardsEligibleStatusDisplayValueMapping[RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH],
      };
    }
    return {
      status: RewardsEligibleStatusEnum.ELIGIBLE,
      displayValue: RewardsEligibleStatusDisplayValueMapping[RewardsEligibleStatusEnum.ELIGIBLE],
    };
  }
}

export default new WalletDetailsService();
