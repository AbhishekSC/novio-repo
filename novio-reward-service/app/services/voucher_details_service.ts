import { DateTime } from 'luxon';
import {
  RegistrationScreenEnum,
  AirpayScreenEnum,
} from '#contracts/enums/customer_api_screens';
import VoucherMaster from '#models/voucher_master';
import VoucherMasterV2 from '#models/voucher_master_v2';
import RewardsReadService from '#services/rewards_read_service';
import VelocityCheckService from '#services/velocity_check_service';
import VoucherPricingService, { VoucherPricingTierEnum } from '#services/voucher_pricing_service';
import CustomerCardTierCache from '#models/customer_card_tier_cache';

// ── Constants ported from customer-api/contracts/constants/Rewards.ts ──
const MAX_COINS_SPENT_IN_CURRENT_MONTH = 1000000;
const MIN_REQUIRED_PREVIOUS_MONTH_COINS = 0;

// ── Enums & message maps ported from customer-api/contracts/enums/Rewards.ts ──
enum RewardsEligibleStatusEnum {
  PREVIOUS_MONTH_NOT_ENOUGH_COINS = 'PREVIOUS_MONTH_NOT_ENOUGH_COINS',
  MAX_COINS_REDEEMED_IN_MONTH = 'MAX_COINS_REDEEMED_IN_MONTH',
  NEED_MORE_NOVIO_COINS_TO_REDEEM = 'NEED_MORE_NOVIO_COINS_TO_REDEEM',
  ELIGIBLE = 'ELIGIBLE',
  CARD_NOT_ISSUED = 'CARD_NOT_ISSUED',
  MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED = 'MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED',
}

const RewardsEligibleStatusMessageMapping: Partial<Record<RewardsEligibleStatusEnum, string>> = {
  [RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH]:
    'You have reached your maximum spend limits.',
  [RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS]:
    'You have not made enough spends last month',
  [RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM]:
    'You need more novio coins to redeem this voucher',
  [RewardsEligibleStatusEnum.CARD_NOT_ISSUED]:
    'Apply novio co-branded card to redeem your coins, now!',
  [RewardsEligibleStatusEnum.MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED]:
    "You've reached the monthly voucher limit for {{brandName}}",
};

// ── UserCategory values used only in shouldHideFdUnder10kUpgrade ──
const YES_BANK_NON_ISSUED_CATEGORIES = ['YES_BANK_NEW_USER', 'YES_BANK_INTERMEDIATE_USER'];

export type VoucherDetailsType = any;

class VoucherDetailsService {
  // ═══════════════════════════════════════════════════════════════════
  //  Helpers — exact 1:1 ports from customer-api
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Port of CustomerWalletService.isCurrentMonthCard
   */
  private isCurrentMonthCard(cardIssuedDate: string | null): boolean {
    if (!cardIssuedDate) return true;
    const d = DateTime.fromISO(cardIssuedDate);
    const now = DateTime.now();
    return d.month === now.month && d.year === now.year;
  }

  /**
   * Port of VoucherPricingService.shouldHideFdUnder10kUpgrade
   * Real logic: hide the FD-upgrade CTA for YES_BANK_NEW_USER and
   * YES_BANK_INTERMEDIATE_USER when the user is TIER_2K or TIER_5K.
   */
  private shouldHideFdUnder10kUpgrade(
    pricingTier: VoucherPricingTierEnum,
    userCategory: string | null,
  ): boolean {
    const isYesBankNonIssuedCategory =
      !!userCategory && YES_BANK_NON_ISSUED_CATEGORIES.includes(userCategory);

    if (!isYesBankNonIssuedCategory) return false;

    return (
      pricingTier === VoucherPricingTierEnum.TIER_2K ||
      pricingTier === VoucherPricingTierEnum.TIER_5K
    );
  }

  /**
   * Port of CustomerWalletService.getRewardsEligibleMessage — ALL 5 CHECKS
   *
   * Check order (matches customer-api exactly):
   *  1. cardIssued (skipped when V2 app version — always true for V2 callers)
   *  2. monthly denomination limit exceeded
   *  3. insufficient coins
   *  4. previous-month earning gate (currently disabled: disablePreviousMonth = false)
   *  5. max coins spent this month
   */
  private getRewardsEligibleMessage(params: {
    currentBalance: number;
    requiredCoins: number;
    currentMonthRedeemedDenominationAmount: number;
    monthlyDenominationRedemptionLimit: number;
    brandName: string;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
    cardIssuedDate: string | null;
    cardIssued: boolean;
    appVersion?: string;
  }): { remark?: string; canRedeem: boolean } {
    const {
      currentBalance,
      requiredCoins,
      currentMonthRedeemedDenominationAmount,
      monthlyDenominationRedemptionLimit,
      brandName,
      previousMonthEarnedCoins,
      currentMonthCoinSpent,
      cardIssuedDate,
      cardIssued,
      appVersion,
    } = params;

    // Port of customer-api's CustomerWalletService.getRewardsEligibleMessage:
    // allowNonCardedUsers depends on the CALLER's appVersion, not a fixed
    // value — V2 callers (appVersion >= VOUCHER_MASTER_V2_APP_VERSION)
    // naturally get true; V1 callers (below that threshold, which is the
    // whole reason they're on the V1 path) naturally get false, same as the
    // original. Do not hardcode this to true — a non-carded customer on an
    // old app version must still be blocked here, as the original did.
    const allowNonCardedUsers = VoucherPricingService.shouldUseVoucherMasterV2(appVersion);

    // Check 1: card not issued
    if (!cardIssued && !allowNonCardedUsers) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[RewardsEligibleStatusEnum.CARD_NOT_ISSUED],
      };
    }

    // Check 2: monthly denomination limit exceeded
    if (currentMonthRedeemedDenominationAmount > monthlyDenominationRedemptionLimit) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[
          RewardsEligibleStatusEnum.MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED
        ]?.replace('{{brandName}}', brandName),
      };
    }

    // Check 3: insufficient coins
    if (currentBalance < requiredCoins) {
      return {
        canRedeem: false,
        remark:
          RewardsEligibleStatusMessageMapping[
            RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM
          ],
      };
    }

    // Check 4: previous-month earning gate
    // In the real codebase disablePreviousMonth is hardcoded false, so this
    // branch is unreachable. Kept for 1:1 fidelity.
    const disablePreviousMonth = false;
    if (
      !this.isCurrentMonthCard(cardIssuedDate) &&
      previousMonthEarnedCoins < MIN_REQUIRED_PREVIOUS_MONTH_COINS &&
      disablePreviousMonth
    ) {
      return {
        canRedeem: false,
        remark:
          RewardsEligibleStatusMessageMapping[
            RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS
          ],
      };
    }

    // Check 5: max coins spent this month
    if (currentMonthCoinSpent > MAX_COINS_SPENT_IN_CURRENT_MONTH) {
      return {
        canRedeem: false,
        remark:
          RewardsEligibleStatusMessageMapping[
            RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH
          ],
      };
    }

    return { canRedeem: true };
  }

  /**
   * Port of VoucherMasterService.getNonCardedVoucherEligibility
   * For non-coin vouchers, only the monthly denomination limit matters.
   */
  private getNonCardedVoucherEligibility(params: {
    currentMonthRedeemedDenominationAmount: number;
    monthlyDenominationRedemptionLimit: number;
    brandName: string;
  }): { remark?: string; canRedeem: boolean } {
    if (params.currentMonthRedeemedDenominationAmount > params.monthlyDenominationRedemptionLimit) {
      return {
        canRedeem: false,
        remark: `You have already reached the monthly redemption limit for ${params.brandName}`,
      };
    }
    return { canRedeem: true };
  }

  /**
   * Port of VoucherMasterService.calculateCoinUsage
   */
  private calculateCoinUsage(params: {
    requiredCoins: number;
    currentBalance: number;
    promoCoins: number;
    normalCoins: number;
  }): { promoUsed: number; normalUsed: number } {
    const { requiredCoins, currentBalance, promoCoins, normalCoins } = params;
    if (currentBalance < requiredCoins) {
      return { promoUsed: 0, normalUsed: 0 };
    }
    let remainingCoins = requiredCoins;
    const promoUsed = Math.min(promoCoins, remainingCoins);
    remainingCoins -= promoUsed;
    const normalUsed = Math.min(normalCoins, remainingCoins);
    return { promoUsed, normalUsed };
  }

  // ── Offer-banner builders ──

  private getNonCardOffer(voucher: any): any {
    return {
      title: 'Or with ### novio Card',
      priceText: `Get at ###₹${Number(voucher.amount10K).toLocaleString('en-IN')}###`,
      highlightColor: '#08C270',
      priceValue: Number(voucher.amount10K),
      cardImageUrl: 'https://cdn.novio.in/static/rewards/novio-purple-card-2.png',
      features: ['Lifetime free', '5% rewards on UPI', 'Instant cashback'],
    };
  }

  private getCardUpgradeOffer(nextTierAmount: number): any {
    return {
      title: `Get this voucher at just ###₹${Number(nextTierAmount).toLocaleString('en-IN')}### with novio Card`,
      highlightColor: '#08C270',
      upgradeMessage: 'Upgrade to ₹10,000 FD to unlock this offer',
      nextTierAmount,
      requiredFdAmount: 10000,
    };
  }

  // ── Tier-upgrade CTA section builder ──

  private getFormattedVoucherTierAmount(
    voucher: any,
    tier: VoucherPricingTierEnum,
  ): string {
    const resolved = VoucherPricingService.resolveVoucher(voucher, tier);
    return resolved ? `₹${resolved.amount}` : '';
  }

  private formatVoucherCtaAmount(amount: number | string): string {
    return `₹${Number(amount).toLocaleString('en-IN')}`;
  }

  /**
   * Port of VoucherMasterService.shouldShowTierUpgradeSection
   */
  private shouldShowTierUpgradeSection(
    pricingTier: VoucherPricingTierEnum,
    hideFdUnder10kUpgrade: boolean,
  ): boolean {
    return pricingTier !== VoucherPricingTierEnum.TIER_10K && !hideFdUnder10kUpgrade;
  }

  /**
   * Port of VoucherMasterService.getVoucherDetailsTierUpgradeSection
   */
  private getTierUpgradeSection(
    pricingTier: VoucherPricingTierEnum,
    voucher: any,
    isYesBank: boolean,
    isIob: boolean,
    userCategory: string | null,
    payAmountText: string,
  ): any[] | null {
    const amount10K = this.getFormattedVoucherTierAmount(voucher, VoucherPricingTierEnum.TIER_10K);
    const currentTierAmount = payAmountText;

    const novioCtaAction = { screen: RegistrationScreenEnum.KYC_START_SCREEN };
    const hideFdUnder10kUpgrade =
      isYesBank || isIob || this.shouldHideFdUnder10kUpgrade(pricingTier, userCategory);

    switch (pricingTier) {
      case VoucherPricingTierEnum.NON_CARDED:
        // Non-discovery authenticated user (discovery logic is not in V2 details)
        return [
          {
            ctaText: `Get novio Card to pay ${amount10K}`,
            highlighted: true,
            ctaAction: novioCtaAction,
          },
          {
            ctaText: `Pay ${currentTierAmount}`,
            ctaAction: { screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN },
          },
        ];
      case VoucherPricingTierEnum.TIER_2K:
      case VoucherPricingTierEnum.TIER_5K:
        if (hideFdUnder10kUpgrade) {
          return [
            {
              ctaText: `Pay ${currentTierAmount}`,
              highlighted: true,
              ctaAction: { screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN },
            },
          ];
        }
        return [
          {
            ctaText: `Upgrade Card to pay ${amount10K}`,
            highlighted: true,
            ctaAction: novioCtaAction,
          },
          {
            ctaText: `Pay ${currentTierAmount}`,
            ctaAction: { screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN },
          },
        ];
      case VoucherPricingTierEnum.TIER_10K:
      default:
        return null;
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  //  Main entry points
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Faithful 1:1 port of VoucherMasterService.getVoucherDetailsV2 +
   * buildV2VouchersWithStatus. Every field, every check order, every
   * fallback matches the original.
   */
  public async getDetailsV2(
    voucherId: string,
    customerId: number,
    appVersion?: string,
  ): Promise<VoucherDetailsType[]> {
    const voucher = await VoucherMasterV2.findBy('id', voucherId);
    if (!voucher) throw new Error('Voucher not found');

    // Parallel fetches — mirrors the original's Promise.all
    const [cardTier, rewardsSummary, cachedTier, relatedVouchers, currentMonthRedeemedDenominationAmount] =
      await Promise.all([
        VoucherPricingService.getCardTier(customerId),
        this.getFullRewardsSummary(customerId),
        CustomerCardTierCache.findBy('customerId', customerId),
        VoucherMasterV2.query().where('groupId', voucher.groupId).andWhere('isActive', true),
        VelocityCheckService.getCurrentMonthRedeemedDenominationAmount(customerId, voucher.brandName),
      ]);

    const pricingTier = VoucherPricingService.getCustomerPricingTier(cardTier);
    const { coins, promoCoins, previousMonthEarnedCoins, currentMonthCoinSpent } = rewardsSummary;
    const currentBalance =
      pricingTier === VoucherPricingTierEnum.NON_CARDED ? 0 : coins + promoCoins;

    const userCategory = cachedTier?.userCategory || null;
    const cardIssuedDate = cachedTier?.cardIssuedDate?.toISO() || null;
    const cardIssued =
      !!cardTier.sbm?.cardIssued ||
      !!cardTier.dcb?.cardIssued ||
      !!cardTier.yesBank?.isCardIssued ||
      !!cardTier.iob?.isCardIssued;

    const isYesBank = !!cardTier.yesBank?.isCardIssued;
    const isIob = !!cardTier.iob?.isCardIssued;
    const hideFdUnder10kUpgrade =
      isYesBank || isIob || this.shouldHideFdUnder10kUpgrade(pricingTier, userCategory);

    // Original adds current voucher's denomination to the already-redeemed total
    const currentMonthRedeemedPlusCurrent =
      Number(currentMonthRedeemedDenominationAmount) + Number(voucher.denomination);

    const results = await Promise.all(
      relatedVouchers.map(async (v) => {
        let resolvedVoucher = VoucherPricingService.resolveVoucher(v, pricingTier);
        if (!resolvedVoucher) return null;

        const cardUpgradeOfferNextTierAmount = resolvedVoucher.nextTierAmount;

        // Fallback to non-carded pricing when user can't afford the carded price
        if (
          pricingTier !== VoucherPricingTierEnum.NON_CARDED &&
          resolvedVoucher.usesCoins &&
          currentBalance < resolvedVoucher.coins
        ) {
          const nonCarded = VoucherPricingService.resolveVoucher(v, VoucherPricingTierEnum.NON_CARDED);
          if (nonCarded) resolvedVoucher = nonCarded;
        }

        // Coin usage split (promo vs normal)
        const coinUsage = resolvedVoucher.usesCoins
          ? this.calculateCoinUsage({
              requiredCoins: resolvedVoucher.coins,
              currentBalance,
              promoCoins,
              normalCoins: coins,
            })
          : { promoUsed: 0, normalUsed: 0 };

        // ── The 5-check eligibility (or non-carded-only check) ──
        const eligibilityCheck = resolvedVoucher.usesCoins
          ? this.getRewardsEligibleMessage({
              currentBalance,
              requiredCoins: resolvedVoucher.coins,
              currentMonthRedeemedDenominationAmount: currentMonthRedeemedPlusCurrent,
              monthlyDenominationRedemptionLimit: resolvedVoucher.monthlyDenominationRedemptionLimit,
              brandName: voucher.brandName,
              previousMonthEarnedCoins,
              currentMonthCoinSpent,
              cardIssuedDate,
              cardIssued,
              appVersion,
            })
          : this.getNonCardedVoucherEligibility({
              currentMonthRedeemedDenominationAmount: currentMonthRedeemedPlusCurrent,
              monthlyDenominationRedemptionLimit: resolvedVoucher.monthlyDenominationRedemptionLimit,
              brandName: voucher.brandName,
            });

        // Tier-upgrade CTA section
        const tierUpgradeSection = this.getTierUpgradeSection(
          pricingTier,
          v,
          isYesBank,
          isIob,
          userCategory,
          this.formatVoucherCtaAmount(resolvedVoucher.amount),
        );

        return {
          ...resolvedVoucher,
          promotionalCoin: coinUsage.promoUsed,
          normalCoin: coinUsage.normalUsed,
          isSelected: v.id === voucherId,
          haveNovioCard: pricingTier !== VoucherPricingTierEnum.NON_CARDED,
          showTierUpgradeComponent: this.shouldShowTierUpgradeSection(pricingTier, hideFdUnder10kUpgrade),
          ctaSection: tierUpgradeSection,
          nonCardOffer:
            pricingTier === VoucherPricingTierEnum.NON_CARDED &&
            tierUpgradeSection &&
            tierUpgradeSection.length > 1
              ? this.getNonCardOffer(v)
              : null,
          cardUpgradeOffer:
            (pricingTier === VoucherPricingTierEnum.TIER_2K ||
              pricingTier === VoucherPricingTierEnum.TIER_5K) &&
            !hideFdUnder10kUpgrade &&
            cardUpgradeOfferNextTierAmount
              ? this.getCardUpgradeOffer(cardUpgradeOfferNextTierAmount)
              : null,
          ...eligibilityCheck,
        };
      }),
    );

    return results.filter(Boolean) as VoucherDetailsType[];
  }

  /**
   * V1 details — simple path (no pricing tiers, no CTA sections)
   */
  // Faithful port of customer-api's VoucherMasterService.getVoucherDetails
  // (the pre-V2, "simple path" method) — real eligibility and coin-usage,
  // against the V1 catalog table, not a stub. The one earlier version of
  // this method queried VoucherMasterV2 and returned canRedeem: true
  // unconditionally for every voucher regardless of the customer's actual
  // balance/card status — both wrong versus the original.
  public async getDetailsV1(
    voucherId: string,
    customerId: number,
    appVersion?: string,
  ): Promise<VoucherDetailsType[]> {
    const voucher = await VoucherMaster.findBy('id', voucherId);
    if (!voucher) throw new Error('Voucher not found');

    const [cardTier, rewardsSummary, cachedTier, relatedVouchers, currentMonthRedeemedDenominationAmount] =
      await Promise.all([
        VoucherPricingService.getCardTier(customerId),
        this.getFullRewardsSummary(customerId),
        CustomerCardTierCache.findBy('customerId', customerId),
        VoucherMaster.query().where('groupId', voucher.groupId).andWhere('isActive', true).orderBy('denomination', 'asc'),
        VelocityCheckService.getCurrentMonthRedeemedDenominationAmount(customerId, voucher.brandName),
      ]);

    const { coins, promoCoins, previousMonthEarnedCoins, currentMonthCoinSpent } = rewardsSummary;
    const currentBalance = coins + promoCoins;

    const cardIssuedDate = cachedTier?.cardIssuedDate?.toISO() || null;
    // Original V1 path only ever checked SBM/DCB/YesBank (it predates IOB
    // card support) — kept faithful rather than also OR-ing in cardTier.iob.
    const cardIssued = !!cardTier.sbm?.cardIssued || !!cardTier.dcb?.cardIssued || !!cardTier.yesBank?.isCardIssued;

    const currentMonthRedeemedPlusCurrent =
      Number(currentMonthRedeemedDenominationAmount) + Number(voucher.denomination);

    return relatedVouchers.map((related) => {
      const { promoUsed, normalUsed } = this.calculateCoinUsage({
        requiredCoins: related.coins,
        currentBalance,
        promoCoins,
        normalCoins: coins,
      });

      const eligibilityCheck = this.getRewardsEligibleMessage({
        currentBalance,
        requiredCoins: related.coins,
        currentMonthRedeemedDenominationAmount: currentMonthRedeemedPlusCurrent,
        monthlyDenominationRedemptionLimit: related.monthlyDenominationRedemptionLimit,
        brandName: voucher.brandName,
        previousMonthEarnedCoins,
        currentMonthCoinSpent,
        cardIssuedDate,
        cardIssued,
        appVersion,
      });

      return {
        ...related.toJSON(),
        promotionalCoin: promoUsed,
        normalCoin: normalUsed,
        isSelected: related.id === voucherId,
        haveNovioCard: cardIssued,
        showTierUpgradeComponent: false,
        ctaText: 'Slide to Pay',
        ctaAction: { screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN },
        ...eligibilityCheck,
      };
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  Data fetching
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Returns the full 4-field summary that getRewardsEligibleMessage needs.
   * Mirrors customer-api's CustomerWalletService.getCustomerRewardsSummary.
   */
  private async getFullRewardsSummary(customerId: number): Promise<{
    coins: number;
    promoCoins: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
  }> {
    const [balance, previousMonthEarned, currentMonthCoinSpent] = await Promise.all([
      RewardsReadService.getCustomerRewardsBalance(customerId),
      RewardsReadService.getMonthEarnedCoins(customerId, 'previous'),
      RewardsReadService.getCurrentMonthCoinSpent(customerId),
    ]);

    return {
      coins: balance.coins,
      promoCoins: balance.promoCoins,
      previousMonthEarnedCoins: previousMonthEarned.totalEarned,
      currentMonthCoinSpent,
    };
  }
}

export default new VoucherDetailsService();
