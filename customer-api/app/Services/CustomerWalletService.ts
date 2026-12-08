import Mobile from 'App/Models/Mobile';
import CustomerService from './CustomerService';
import { RewardsCategoryFilterType } from 'Contracts/types/Reward';
import {
  MAX_COINS_SPENT_IN_CURRENT_MONTH,
  MIN_REQUIRED_PREVIOUS_MONTH_COINS,
} from 'Contracts/constants/Rewards';
import {
  RewardsEligibleStatusDisplayValueMapping,
  RewardsEligibleStatusEnum,
  RewardsEligibleStatusHeaderBanner,
  RewardsEligibleStatusMessageMapping,
  RewardsSummaryStatusEnum,
  RewardsSummaryTypeEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from 'Contracts/enums/Rewards';
import Database from '@ioc:Adonis/Lucid/Database';
import RewardsSummary from 'App/Models/RewardsSummary';
import { DateTime } from 'luxon';
import RewardsTransaction from 'App/Models/RewardsTransaction';
import Customer from 'App/Models/Customer';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import Event from '@ioc:Adonis/Core/Event';
import RewardsService, { RewardsTierUpgradeBannerType } from './RewardsService';
import Utils from 'App/Utils/Utils';
// Migrated to novio-reward-service — VoucherMaster/RewardsCategoryFilterMap/
// RewardsCategoryFilterEnum/VoucherPricingService/VoucherPricingTierEnum/
// IobCustomerDetail were only used by the now-retired
// getCustomerWalletDetailsOld()/getDiscoveryUserWalletDetailsOld() below.
// import VoucherMaster from 'App/Models/VoucherMaster';
// import { RewardsCategoryFilterMap } from 'Contracts/constants/Rewards';
// import { RewardsCategoryFilterEnum } from 'Contracts/enums/Rewards';
// import VoucherPricingService, { VoucherPricingTierEnum } from './VoucherPricingService';
// import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import RewardServiceReadClient from './RewardServiceReadClient';
import { TRAVEL_PROMO_COINS_SOURCE } from 'Contracts/constants/OnArrival';

export type CustomerWalletDetails = {
  customerWallet: {
    customerId: number;
    coins: number;
    promotionalCoins: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
    currentBalance: number;
    isActive: boolean;
  };
  rewardCoinsInfo: Array<{ coins: string; description: string }>;
  headerBanner?: string;
  message?: string;
  filters: RewardsCategoryFilterType;
  haveNovioCard: boolean;
  tierUpgradeBanner: RewardsTierUpgradeBannerType | null;
};

export type LatestExpiringCoinsData = {
  expiryDate: string;
  balance: number;
};

class CustomerWalletService {
  private readonly rewardCoinsInfo = [
    { coins: 'Promo Coins', description: 'Earned during special promos or limited-time offers.' },
    { coins: 'Earned Coins', description: 'Earned on spend using your novio Credit Card, UPI & Flight Bookings' },
  ];

  // Migrated to novio-reward-service — balance, voucher categories, card
  // tier, header banner and eligibility-status logic all moved there (see
  // WalletDetailsService.getCustomerWalletDetails). Only the two genuinely
  // novio-api-only pieces stay here: firing CleverTap/Mixpanel analytics
  // (SDK credentials live here) and the customer.meta dedupe check that
  // decides whether to fire them — both using the eligibilityStatus
  // reward-service already computed and returned, not re-derived locally.
  public async getCustomerWalletDetails(
    authUser: Mobile,
    appVersion?: string,
    simBindingSignature?: string,
  ): Promise<CustomerWalletDetails> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const result = await RewardServiceReadClient.getWalletDetails(customer.id, appVersion, simBindingSignature);

    let isSentEvent = false;
    if (customer.meta?.rewardsEligibilityStatus !== result.eligibilityStatus) {
      isSentEvent = true;
      const meta = Object.assign({}, customer.meta, {
        rewardsEligibilityStatus: result.eligibilityStatus,
      });
      await Customer.validateUpdate(customer.id, { meta });
    }

    if (isSentEvent) {
      const displayValue =
        RewardsEligibleStatusDisplayValueMapping[result.eligibilityStatus as RewardsEligibleStatusEnum] ??
        result.eligibilityStatus;
      Event.emit('clevertap:novio_coins_eligible_status', {
        novioCoinsEligibleStatus: displayValue,
        customerId: customer.id,
        step: CleverTapEventEnum.CT_NOVIO_COINS_ELIGIBLE_STATUS,
      });

      Event.emit('mixpanel:novio_coins_eligible_status', {
        customerId: customer.id,
        novioCoinsEligibleStatus: displayValue,
        step: MixPanelEventsEnum.MP_NOVIO_COINS_ELIGIBLE_STATUS,
      });
    }

    return {
      customerWallet: result.customerWallet,
      rewardCoinsInfo: this.rewardCoinsInfo,
      headerBanner: result.headerBanner,
      filters: result.filters as RewardsCategoryFilterType,
      haveNovioCard: result.haveNovioCard,
      tierUpgradeBanner: result.tierUpgradeBanner as RewardsTierUpgradeBannerType | null,
    };
  }

  // Migrated to novio-reward-service — see
  // WalletDetailsService.getDiscoveryUserWalletDetails. Pure delegate: no
  // customer identity involved here at all, so nothing stays local.
  public async getDiscoveryUserWalletDetails(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _discoveryToken: string,
    appVersion?: string,
  ): Promise<CustomerWalletDetails> {
    const result = await RewardServiceReadClient.getDiscoveryWalletDetails(appVersion);
    return {
      customerWallet: result.customerWallet,
      rewardCoinsInfo: this.rewardCoinsInfo,
      headerBanner: result.headerBanner,
      filters: result.filters as RewardsCategoryFilterType,
      haveNovioCard: result.haveNovioCard,
      tierUpgradeBanner: result.tierUpgradeBanner as RewardsTierUpgradeBannerType | null,
    };
  }

  public async getCustomerRewardsSummary(
    customerId: number,
    excludeTravelCoin = false,
  ): Promise<{
    coins: number;
    promoCoins: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
  }> {
    // Coin-ledger transaction history has migrated to novio-reward-service —
    // VOUCHER_PURCHASE debits are exclusively there now (no local
    // contribution possible), and CREDIT earnings only remain local for
    // OnArrival's own sources (FLIGHT_EARNED, Travel Promo Coins).
    const walletSumDetails = await RewardsTransaction.query()
      .where(RewardsTransaction.columnName('customerId'), customerId)
      .andWhere(RewardsTransaction.columnName('status'), RewardsTransactionStatusEnum.COMPLETED)
      .andWhere(RewardsTransaction.queryColumn('isDeleted'), false)
      .andWhereNot(RewardsTransaction.columnName('purpose'), RewardsTransactionPurposeEnum.REWARDS_EARNED)
      .andWhere((query) => {
        query
          .whereNot(RewardsTransaction.columnName('purpose'), RewardsTransactionPurposeEnum.PROMO_EARNED)
          .orWhere(RewardsTransaction.columnName('source'), TRAVEL_PROMO_COINS_SOURCE);
      })
      .select(
        Database.raw(
          ` COALESCE(SUM(CASE
        WHEN type = ? AND DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '1 month' = DATE_TRUNC('month', created_at)
        THEN coins END), 0) AS previous_month_earned`,
          [RewardsTransactionTypeEnum.CREDIT],
        ),
      )
      .pojo<{ previous_month_earned: number }>()
      .first();

    const [remotePreviousMonth, remoteCurrentMonthSpent] = await Promise.all([
      RewardServiceReadClient.getMonthEarnedCoins(customerId, 'previous'),
      RewardServiceReadClient.getCurrentMonthCoinSpent(customerId),
    ]);

    const previousMonthEarnedCoins = Number(walletSumDetails?.previous_month_earned || 0) + remotePreviousMonth.totalEarned;
    const currentMonthCoinSpent = remoteCurrentMonthSpent;

    const { coins, promoCoins } = await RewardsService.getCustomerRewardsBalance(customerId, excludeTravelCoin);

    return {
      coins,
      promoCoins,
      previousMonthEarnedCoins,
      currentMonthCoinSpent,
    };
  }

  private isCurrentMonthCard(cardIssueDate: DateTime): boolean {
    const currentDate = DateTime.now();
    return !cardIssueDate || (cardIssueDate.month === currentDate.month && cardIssueDate.year === currentDate.year);
  }

  public getRewardsHeaderBanner({
    currentBalance,
    previousMonthEarnedCoins,
    currentMonthCoinSpent,
    isNotEnoughCoinsAvailable,
    cardIssuedDate,
  }: {
    currentBalance: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
    isNotEnoughCoinsAvailable?: boolean;
    cardIssuedDate: DateTime;
  }): string {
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

  public getRewardsEligibleMessage({
    currentBalance,
    requiredCoins,
    previousMonthEarnedCoins,
    currentMonthCoinSpent,
    cardIssuedDate,
    cardIssued,
    currentMonthRedeemedDenominationAmount,
    brandName,
    monthlyDenominationRedemptionLimit,
    appVersion,
  }: {
    currentBalance: number;
    requiredCoins: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
    cardIssuedDate: DateTime;
    currentMonthRedeemedDenominationAmount: number;
    brandName: string;
    monthlyDenominationRedemptionLimit: number;
    cardIssued: boolean;
    appVersion?: string;
  }): { remark?: string; canRedeem: boolean } {
    //TODO: Remove this when the previous month condition applies.
    const disablePreviousMonth = false;
    const allowNonCardedUsers = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.VOUCHER_MASTER_V2_APP_VERSION,
    );

    if (!cardIssued && !allowNonCardedUsers) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[RewardsEligibleStatusEnum.CARD_NOT_ISSUED],
      };
    }
    if (currentMonthRedeemedDenominationAmount > monthlyDenominationRedemptionLimit) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[
          RewardsEligibleStatusEnum.MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED
        ]?.replace('{{brandName}}', brandName),
      };
    }
    if (currentBalance < requiredCoins) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM],
      };
    }
    if (
      !this.isCurrentMonthCard(cardIssuedDate) &&
      previousMonthEarnedCoins < MIN_REQUIRED_PREVIOUS_MONTH_COINS &&
      disablePreviousMonth
    ) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS],
      };
    }
    if (currentMonthCoinSpent > MAX_COINS_SPENT_IN_CURRENT_MONTH) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH],
      };
    }
    return { canRedeem: true };
  }

  public async getCustomerCoinsSpent(
    customerId: number,
  ): Promise<{ coins: number; promotionalCoins: number; coinsHold: number; promotionalCoinsHold: number }> {
    const customerRewardsBalance = await RewardsSummary.query()
      .select([
        Database.raw('SUM(spent) as balance'),
        Database.raw('SUM(hold) as hold'),
        RewardsSummary.queryColumn('type'),
      ])
      .where(RewardsSummary.columnName('customerId'), customerId)
      .groupBy(RewardsSummary.queryColumn('type'));

    let coins = 0;
    let promotionalCoins = 0;
    let promotionalCoinsHold = 0;
    let coinsHold = 0;

    for (const summary of customerRewardsBalance) {
      if (summary.type === RewardsSummaryTypeEnum.PROMOTIONAL) {
        promotionalCoins = Number(summary.balance || 0);
        promotionalCoinsHold = Number(summary.hold || 0);
      } else {
        coins = Number(summary.balance || 0);
        coinsHold = Number(summary.hold || 0);
      }
    }
    return { coins, promotionalCoins, promotionalCoinsHold, coinsHold };
  }

  public getRewardsEligibilityStatusDisplayValue({
    currentBalance,
    previousMonthEarnedCoins,
    currentMonthCoinSpent,
  }: {
    currentBalance: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
  }): { status: RewardsEligibleStatusEnum; displayValue: string } {
    if (currentBalance === 0) {
      return {
        status: RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM,
        displayValue:
          RewardsEligibleStatusDisplayValueMapping[RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM],
      };
    }
    if (previousMonthEarnedCoins < MIN_REQUIRED_PREVIOUS_MONTH_COINS) {
      return {
        status: RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS,
        displayValue:
          RewardsEligibleStatusDisplayValueMapping[RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS],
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

  public async promotionalCoinsExpirationEvent(customerId: number): Promise<void> {
    const rewardsSummaries = await RewardsSummary.query()
      .select(
        Database.raw('SUM(balance) AS expired_coins'),
        Database.raw(`(end_date AT TIME ZONE 'Asia/Kolkata')::DATE AS end_date`),
      )
      .where({
        type: RewardsSummaryTypeEnum.PROMOTIONAL,
        customerId,
        status: RewardsSummaryStatusEnum.ACTIVE,
      })
      .pojo<{ expired_coins: number; end_date: Date }>()
      .groupByRaw(`(end_date AT TIME ZONE 'Asia/Kolkata')::DATE`)
      .orderByRaw(`(end_date AT TIME ZONE 'Asia/Kolkata')::DATE ASC`)
      .first();
    if (rewardsSummaries) {
      const data = {
        customerId,
        novioCoinsPromotionalExpirationCount: rewardsSummaries?.expired_coins,
        novioCoinsPromotionalExpirationDate: rewardsSummaries?.end_date
          ? DateTime.fromJSDate(rewardsSummaries.end_date).toFormat('dd/MM/yyyy')
          : '',
      };
      Event.emit('clevertap:novio_coins_promotional_expiration', {
        ...data,
        step: CleverTapEventEnum.CT_NOVIO_COINS_PROMOTIONAL_EXPIRATION,
      });

      Event.emit('mixpanel:novio_coins_promotional_expiration', {
        ...data,
        step: MixPanelEventsEnum.MP_NOVIO_COINS_PROMOTIONAL_EXPIRATION,
        novioCoinsPromotionalExpirationDate: rewardsSummaries?.end_date
          ? DateTime.fromJSDate(rewardsSummaries.end_date).toFormat('MM/dd/yyyy')
          : '',
      });
    }
  }

  public async totalCoinsExpirationEvent(customerId: number): Promise<void> {
    const rewardsSummary = await RewardsSummary.query()
      .select([Database.raw('SUM(balance) as total_expired_balance')])
      .pojo<{ total_expired_balance: number }>()
      .where({
        type: RewardsSummaryTypeEnum.PROMOTIONAL,
        status: RewardsSummaryStatusEnum.EXPIRED,
        customerId,
      })
      .first();

    if (!rewardsSummary) {
      return;
    }

    Event.emit('clevertap:novio_coins_total_expired', {
      customerId,
      novioCoinsTotalExpired: rewardsSummary.total_expired_balance,
      step: CleverTapEventEnum.CT_NOVIO_COINS_TOTAL_EXPIRED,
    });

    Event.emit('mixpanel:novio_coins_total_expired', {
      customerId,
      novioCoinsTotalExpired: rewardsSummary.total_expired_balance,
      step: MixPanelEventsEnum.MP_NOVIO_COINS_TOTAL_EXPIRED,
    });
  }

  public async coinsBalanceEvent({
    customerId,
    type,
    createdAt,
  }: {
    customerId: number;
    type: RewardsSummaryTypeEnum;
    createdAt: DateTime;
  }): Promise<void> {
    const mobile = await Mobile.findOneBy({ customerId });
    if (mobile) {
      const [customerBalance, spentCoins] = await Promise.all([
        RewardsService.getCustomerRewardsBalance(customerId),
        this.getCustomerCoinsSpent(customerId),
      ]);

      let promotionCoinsReceivedDate;
      if (type === RewardsSummaryTypeEnum.PROMOTIONAL) {
        promotionCoinsReceivedDate = createdAt;
      }
      const data = {
        novioCoinsBalance: customerBalance.coins + customerBalance.promoCoins,
        novioNormalCoinsBalance: customerBalance.coins,
        novioPromotionalCoinsBalance: customerBalance.promoCoins,
        novioNormalCoinsHold: spentCoins.coinsHold,
        novioPromotionalCoinsHold: spentCoins.promotionalCoinsHold,
        novioNormalCoinsSpentTillDate: spentCoins.coins,
        novioPromotionalCoinsSpentTillDate: spentCoins.promotionalCoins,
        promotionCoinsReceivedDate,
      };

      Event.emit('clevertap:novio_coins_balance', {
        ...data,
        customerId,
        step: CleverTapEventEnum.CT_NOVIO_COINS_BALANCE,
      });
      Event.emit('mixpanel:novio_coins_balance', {
        ...data,
        customerId,
        step: MixPanelEventsEnum.MP_NOVIO_COINS_BALANCE,
      });
    }
  }

  public async getLatestExpiringCoinsSum(customerId: number): Promise<LatestExpiringCoinsData | undefined> {
    const data = await RewardsSummary.query()
      .pojo<{
        expiryDate: string;
        balance: number;
      }>()
      .select([
        Database.raw(`DATE(${RewardsSummary.queryColumn('endDate')} + '5:30') as "expiryDate"`),
        Database.raw('SUM(balance) as balance'),
      ])
      .where({
        status: RewardsSummaryStatusEnum.ACTIVE,
        type: RewardsSummaryTypeEnum.PROMOTIONAL,
        customerId,
      })
      .andWhereRaw(`${RewardsSummary.queryColumn('endDate')} BETWEEN NOW() AND NOW() + INTERVAL '15 days'`)
      .groupBy('expiryDate')
      .orderBy('expiryDate');
    return data.find((item) => item.balance);
  }

  public async getLatestExpiringCoinsData(customerId: number, limit?: number): Promise<LatestExpiringCoinsData[]> {
    return RewardsSummary.query()
      .pojo<{
        expiryDate: string;
        balance: number;
      }>()
      .select([
        `${RewardsSummary.queryColumn('balance')} as balance`,
        Database.raw(`DATE(${RewardsSummary.queryColumn('endDate')} + '5:30') as "expiryDate"`),
      ])
      .where({
        status: RewardsSummaryStatusEnum.ACTIVE,
        type: RewardsSummaryTypeEnum.PROMOTIONAL,
        customerId,
      })
      .andWhereRaw(`${RewardsSummary.queryColumn('balance')} <> 0`)
      .andWhereRaw(`${RewardsSummary.queryColumn('endDate')} BETWEEN NOW() AND NOW() + INTERVAL '15 days'`)
      .orderBy(`${RewardsSummary.queryColumn('endDate')}`, 'asc')
      .if(limit, (ifQuery) => {
        ifQuery.limit(limit as number);
      });
  }
}

export default new CustomerWalletService();
