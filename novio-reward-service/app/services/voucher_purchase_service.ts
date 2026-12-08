import VoucherMaster from '#models/voucher_master';
import VoucherMasterV2 from '#models/voucher_master_v2';
import RewardsReadService from '#services/rewards_read_service';
import VoucherPricingService, { VoucherPricingTierEnum } from '#services/voucher_pricing_service';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';
import RewardsTransaction from '#models/rewards_transaction';
import NovioApiClient from '#services/novio_api_client';
import CommonHelper from '#helpers/common';

import VelocityCheckService from '#services/velocity_check_service';
import {
  RewardsEligibleStatusEnum,
  RewardsEligibleStatusMessageMapping,
  MAX_COINS_SPENT_IN_CURRENT_MONTH,
  MIN_REQUIRED_PREVIOUS_MONTH_COINS,
} from '#contracts/enums/rewards_eligibility';

export class VoucherNotFoundError extends Error {}
export class NotEligibleError extends Error {}

export type PreparePurchaseResultType = {
  canRedeem: true;
  voucher: {
    id: string;
    brandName: string;
    title: string;
    denomination: number;
    amount: number;
    savings: number;
    coins: number;
    partner: string;
    productCode: string;
    uatProductCode: string;
    monthlyDenominationRedemptionLimit: number;
    logo: string;
    voucherBanner: string;
    voucherCardBanner: string;
    pricingTier?: VoucherPricingTierEnum;
    [key: string]: unknown;
  };
};

// Faithful port of the voucher-domain half of customer-api's
// purchaseRewardsVoucher()/purchaseRewardsVoucherV2() — voucher lookup,
// pricing-tier resolution, and the coins/eligibility decision
// (CustomerWalletService.getRewardsEligibleMessage). Payment stays in
// novio-api (it initiates the actual Airpay/PayU transaction *after* this
// check passes, then calls this service's sibling burn/initiate itself) —
// this only answers "is this purchase allowed, and what does it cost."
class VoucherPurchaseService {
  public async prepare(data: {
    customerId: number;
    voucherId: string;
    appVersion?: string;
  }): Promise<PreparePurchaseResultType> {
    const { customerId, voucherId, appVersion } = data;

    const useV2 = VoucherPricingService.shouldUseVoucherMasterV2(appVersion);

    const [balance, previousMonth, currentMonthSpent, cardTier] = await Promise.all([
      RewardsReadService.getCustomerRewardsBalance(customerId),
      RewardsReadService.getMonthEarnedCoins(customerId, 'previous'),
      RewardsReadService.getCurrentMonthCoinSpent(customerId),
      VoucherPricingService.getCardTier(customerId),
    ]);
    // OnArrival's own local EARN sources contribute to previousMonthEarnedCoins
    // in the real system too — not available here, so this is a known,
    // slight under-count for customers with OnArrival earnings this month.
    const currentBalance = balance.coins + balance.promoCoins;

    let resolvedVoucher: PreparePurchaseResultType['voucher'];
    let brandName: string;
    let monthlyDenominationRedemptionLimit: number;

    let usesCoins = true;
    let effectiveBalance = currentBalance;

    if (useV2) {
      const voucher = await VoucherMasterV2.find(voucherId);
      if (!voucher) {
        throw new VoucherNotFoundError('Voucher not found');
      }
      const pricingTier = VoucherPricingService.getCustomerPricingTier(cardTier);
      // Faithful port: at the NON_CARDED pricing tier the customer's coin
      // balance is treated as 0 for this purchase's eligibility math — the
      // real code does the same (non-carded pricing pays full cash, no
      // coins involved).
      effectiveBalance = pricingTier === VoucherPricingTierEnum.NON_CARDED ? 0 : currentBalance;

      let resolved = VoucherPricingService.resolveVoucher(voucher, pricingTier);
      if (!resolved) {
        throw new NotEligibleError('Voucher not available for your pricing tier');
      }

      // Faithful port: if the requested tier needs more coins than the
      // customer actually has, fall back to the non-carded price (full
      // cash, no coins) rather than failing outright.
      if (
        pricingTier !== VoucherPricingTierEnum.NON_CARDED &&
        resolved.usesCoins &&
        effectiveBalance < resolved.coins
      ) {
        const nonCardedResolved = VoucherPricingService.resolveVoucher(voucher, VoucherPricingTierEnum.NON_CARDED);
        if (!nonCardedResolved) {
          throw new NotEligibleError('This voucher is not available for purchase at this time.');
        }
        resolved = nonCardedResolved;
      }

      brandName = resolved.brandName;
      monthlyDenominationRedemptionLimit = resolved.monthlyDenominationRedemptionLimit;
      usesCoins = resolved.usesCoins;
      resolvedVoucher = {
        id: resolved.id,
        brandName: resolved.brandName,
        title: resolved.title,
        denomination: resolved.denomination,
        amount: resolved.amount,
        savings: resolved.savings,
        coins: resolved.coins,
        partner: resolved.partner,
        productCode: resolved.productCode,
        uatProductCode: resolved.uatProductCode,
        monthlyDenominationRedemptionLimit: resolved.monthlyDenominationRedemptionLimit,
        logo: resolved.logo,
        voucherBanner: resolved.voucherBanner,
        voucherCardBanner: resolved.voucherCardBanner,
        pricingTier: resolved.pricingTier,
      };
    } else {
      const voucher = await VoucherMaster.find(voucherId);
      if (!voucher) {
        throw new VoucherNotFoundError('Voucher not found');
      }
      brandName = voucher.brandName;
      monthlyDenominationRedemptionLimit = voucher.monthlyDenominationRedemptionLimit;
      resolvedVoucher = {
        id: voucher.id,
        brandName: voucher.brandName,
        title: voucher.title,
        denomination: voucher.denomination,
        amount: voucher.amount,
        savings: voucher.savings,
        coins: voucher.coins,
        partner: voucher.partner,
        productCode: voucher.productCode,
        uatProductCode: voucher.uatProductCode ?? '',
        monthlyDenominationRedemptionLimit: voucher.monthlyDenominationRedemptionLimit,
        logo: voucher.logo,
        voucherBanner: voucher.voucherBanner,
        voucherCardBanner: voucher.voucherCardBanner ?? voucher.voucherBanner,
        header: voucher.header,
        subHeader: voucher.subHeader,
        productDescription: voucher.productDescription,
        termsAndConditions: voucher.termsAndConditions,
        steps: voucher.steps,
        costToCredilio: voucher.costToCredilio,
        category: voucher.category,
        redemptionLink: voucher.redemptionLink,
        taxAndCharges: voucher.taxAndCharges,
      };
    }

    // Payment-domain / Phase-3-scoped checks (velocity, redemption block
    // list, monthly redeemed-denomination amount) stay in novio-api.
    const velocityResult = await VelocityCheckService.checkVelocityLimits(customerId);
    if (!velocityResult.status) {
      throw new NotEligibleError(velocityResult.messages || 'Purchase velocity limit exceeded');
    }

    const isBlocked = await VelocityCheckService.isCustomerBlockListed(customerId);
    if (isBlocked) {
      throw new NotEligibleError(
        'Your reward redemption is temporarily unavailable. Please contact novio support for assistance.',
      );
    }

    const currentMonthRedeemedDenominationAmount = await VelocityCheckService.getCurrentMonthRedeemedDenominationAmount(
      customerId,
      brandName,
    );

    const updatedCurrentMonthRedeemedDenominationAmount =
      Number(currentMonthRedeemedDenominationAmount) + Number(resolvedVoucher.denomination);

    // Faithful port: a resolved V2 voucher that doesn't use coins (pure
    // cash, non-carded pricing) only needs the monthly-denomination-limit
    // check, not the full coins/card-issued eligibility check.
    const eligibilityMessage = usesCoins
      ? this.getRewardsEligibleMessage({
          currentBalance: effectiveBalance,
          requiredCoins: resolvedVoucher.coins,
          previousMonthEarnedCoins: previousMonth.totalEarned,
          currentMonthCoinSpent: currentMonthSpent,
          cardIssuedDate: cardTier.cardIssuedDate,
          cardIssued: cardTier.cardIssued,
          currentMonthRedeemedDenominationAmount: updatedCurrentMonthRedeemedDenominationAmount,
          brandName,
          monthlyDenominationRedemptionLimit,
          appVersion,
        })
      : this.getNonCardedVoucherEligibility({
          currentMonthRedeemedDenominationAmount: updatedCurrentMonthRedeemedDenominationAmount,
          monthlyDenominationRedemptionLimit,
        });

    if (!eligibilityMessage.canRedeem) {
      throw new NotEligibleError(eligibilityMessage.remark ?? 'You are not eligible to redeem this voucher.');
    }

    return { canRedeem: true, voucher: resolvedVoucher };
  }

  // New: reward-service owns voucher-purchase orchestration end to end now
  // (behind Kong, this is what customer-api's purchaseRewardsVoucher() used
  // to be). Payment stays owned by customer-api — initiatePaymentGatewayTransaction
  // is the one remaining bridge call, same bridge-call shape already used
  // elsewhere (checkPurchaseEligibility, getCardTierSummary, etc).
  //
  // Known, deliberately-accepted gap: the burn hold's `orderId` field is
  // normally the idempotency key for a retried initiate() call, but the
  // actual orderId only exists once customer-api's payment-gateway call
  // returns (it's generated by Airpay/PayU, not chosen in advance) — so the
  // hold is created without it and backfilled locally right after. A retry
  // landing in the narrow window before that backfill completes would not be
  // caught by that specific idempotency check. Acceptable for now; a
  // dedicated client-side idempotency key on this endpoint would close that
  // gap fully if it becomes a real problem.
  public async initiate(data: { customerId: number; voucherId: string; appVersion?: string }): Promise<{
    voucherId: string;
    initiateTransaction: true;
    paymentGateway: string;
    initiateTransactionData: Record<string, unknown>;
    orderId: string;
    transactionId: number;
    chmod?: string;
    enforcePaymentList?: Record<string, unknown>[];
    // Matches customer-api's RewardsScreenEnum.REWARD_PAYMENT_GATEWAY_SCREEN
    // contract value exactly — mobile already reads this field from
    // purchaseRewardsVoucher()'s response to know which screen to navigate
    // to next. Must stay byte-for-byte identical to the pre-migration shape.
    action: { screen: 'REWARD_PAYMENT_GATEWAY_SCREEN' };
  }> {
    const prepared = await this.prepare(data);
    const resolvedVoucher = prepared.voucher;

    const preGeneratedOrderId = `novio_${CommonHelper.uniqueString()}`;

    const hold = await RewardsBurnTransactionService.initiateRewardPurchaseTransaction({
      customerId: data.customerId,
      coins: resolvedVoucher.coins,
      voucherId: resolvedVoucher.id,
      orderId: preGeneratedOrderId,
      meta: {
        voucher: resolvedVoucher,
      },
    });

    let paymentResult;
    try {
      paymentResult = await NovioApiClient.initiatePaymentGatewayTransaction({
        customerId: data.customerId,
        voucher: resolvedVoucher,
        rewardsTransactionId: hold.rewardsTransactionId,
        appVersion: data.appVersion,
      });
    } catch (error) {
      // The hold already exists at this point (coins moved from balance to
      // hold) — without this, a failed/unreachable payment-gateway call would
      // leave those coins stuck in HELD forever with nothing to release them.
      // cancelRewardTransaction() reverses exactly that (hold -> back to
      // balance), same as the existing cancel path used elsewhere for a
      // failed/timed-out purchase.
      await RewardsBurnTransactionService.cancelRewardTransaction(hold.rewardsTransactionId);
      throw error;
    }

    // Local-only backfill — no second customer-api call needed, reward-service
    // already owns this row.
    await RewardsTransaction.query().where('id', hold.rewardsTransactionId).update({ orderId: paymentResult.orderId });

    return {
      voucherId: data.voucherId,
      initiateTransaction: true,
      // Spread, not cherry-picked — matches purchaseRewardsVoucher()'s own
      // `...paymentInitiateResult` exactly, so any field customer-api adds to
      // this response later (chmod/enforcePaymentList today) flows through
      // automatically instead of being silently dropped here.
      ...paymentResult,
      action: { screen: 'REWARD_PAYMENT_GATEWAY_SCREEN' },
    };
  }

  // Faithful port of RewardsService.getNonCardedVoucherEligibility().
  private getNonCardedVoucherEligibility(params: {
    currentMonthRedeemedDenominationAmount: number;
    monthlyDenominationRedemptionLimit: number;
  }): { remark?: string; canRedeem: boolean } {
    return {
      canRedeem: params.currentMonthRedeemedDenominationAmount <= params.monthlyDenominationRedemptionLimit,
    };
  }

  // Faithful port of CustomerWalletService.getRewardsEligibleMessage().
  private getRewardsEligibleMessage(params: {
    currentBalance: number;
    requiredCoins: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
    cardIssuedDate: string | null;
    currentMonthRedeemedDenominationAmount: number;
    brandName: string;
    monthlyDenominationRedemptionLimit: number;
    cardIssued: boolean;
    appVersion?: string;
  }): { remark?: string; canRedeem: boolean } {
    // Real code hardcodes this false ("TODO: Remove this when the previous
    // month condition applies") — the previous-month branch below is
    // dormant in the real system too, kept dormant here to match.
    const disablePreviousMonth = false;
    const allowNonCardedUsers = VoucherPricingService.shouldUseVoucherMasterV2(params.appVersion);

    if (!params.cardIssued && !allowNonCardedUsers) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[RewardsEligibleStatusEnum.CARD_NOT_ISSUED],
      };
    }
    if (params.currentMonthRedeemedDenominationAmount > params.monthlyDenominationRedemptionLimit) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[
          RewardsEligibleStatusEnum.MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED
        ]?.replace('{{brandName}}', params.brandName),
      };
    }
    if (params.currentBalance < params.requiredCoins) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM],
      };
    }
    if (
      !this.isCurrentMonthCard(params.cardIssuedDate) &&
      params.previousMonthEarnedCoins < MIN_REQUIRED_PREVIOUS_MONTH_COINS &&
      disablePreviousMonth
    ) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS],
      };
    }
    if (params.currentMonthCoinSpent > MAX_COINS_SPENT_IN_CURRENT_MONTH) {
      return {
        canRedeem: false,
        remark: RewardsEligibleStatusMessageMapping[RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH],
      };
    }
    return { canRedeem: true };
  }

  private isCurrentMonthCard(cardIssuedDate: string | null): boolean {
    if (!cardIssuedDate) {
      return true;
    }
    const issued = new Date(cardIssuedDate);
    const now = new Date();
    return issued.getUTCMonth() === now.getUTCMonth() && issued.getUTCFullYear() === now.getUTCFullYear();
  }
}

export default new VoucherPurchaseService();
