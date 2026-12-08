import type VoucherMasterV2 from '#models/voucher_master_v2';
import CustomerCardTierCache from '#models/customer_card_tier_cache';
import NovioApiClient, { type CardTierSummaryType } from '#services/novio_api_client';
import { DateTime } from 'luxon';

// VoucherPricingService — pricing-tier resolution and VoucherMasterV2
// tier-column dereferencing logic. Driven by local CustomerCardTierCache
// (matching novio-upi-service's UpiCustomerDetail pattern), eliminating
// repetitive cross-service HTTP calls to novio-api.
export enum VoucherPricingTierEnum {
  NON_CARDED = 'nonCarded',
  TIER_2K = '2K',
  TIER_5K = '5K',
  TIER_10K = '10K',
}

export type VoucherPricingTier = VoucherPricingTierEnum;

export type ResolvedVoucherMasterV2Type = {
  id: string;
  header: string;
  subHeader: string | null;
  brandName: string;
  denomination: number;
  isActive: boolean;
  partner: string;
  productCode: string;
  uatProductCode: string;
  title: string;
  productDescription: string;
  coins: number;
  amount: number;
  savings: number;
  logo: string;
  termsAndConditions: { points: string[] };
  steps: { points: string[] };
  groupId: string;
  redemptionLink: string;
  taxAndCharges: number;
  voucherBanner: string;
  voucherCardBanner: string;
  category: string;
  order: number;
  costToCredilio: number;
  monthlyDenominationRedemptionLimit: number;
  pricingTier: VoucherPricingTier;
  requestedPricingTier: VoucherPricingTier;
  nextTierAmount?: number;
  usesCoins: boolean;
  sourceVersion: 'v2';
};

type VoucherTierConfigType = {
  savingsKey: keyof VoucherMasterV2;
  amountKey: keyof VoucherMasterV2;
  coinsKey: keyof VoucherMasterV2;
  isActiveKey: keyof VoucherMasterV2;
};

class VoucherPricingService {
  private readonly tierConfig: Record<VoucherPricingTierEnum, VoucherTierConfigType> = {
    [VoucherPricingTierEnum.NON_CARDED]: {
      savingsKey: 'savingNonCarded',
      amountKey: 'amountNonCarded',
      coinsKey: 'coinsNonCarded',
      isActiveKey: 'isActiveNonCarded',
    },
    [VoucherPricingTierEnum.TIER_2K]: {
      savingsKey: 'saving2K',
      amountKey: 'amount2K',
      coinsKey: 'coins2K',
      isActiveKey: 'isActive2K',
    },
    [VoucherPricingTierEnum.TIER_5K]: {
      savingsKey: 'saving5K',
      amountKey: 'amount5K',
      coinsKey: 'coins5K',
      isActiveKey: 'isActive5K',
    },
    [VoucherPricingTierEnum.TIER_10K]: {
      savingsKey: 'saving10K',
      amountKey: 'amount10K',
      coinsKey: 'coins10K',
      isActiveKey: 'isActive10K',
    },
  };

  public shouldUseVoucherMasterV2(appVersion?: string): boolean {
    return this.isAppVersionGreaterOrEqualToBaseVersion(appVersion, '1.9.6');
  }

  private isAppVersionGreaterOrEqualToBaseVersion(appVersion: string | undefined, baseVersion: string): boolean {
    if (!appVersion) {
      return false;
    }
    const parseVersion = (v: string): number[] => v.split('.').map(Number);
    const [v1, v2, v3] = parseVersion(appVersion);
    const [b1, b2, b3] = parseVersion(baseVersion);

    if (v1 !== b1) {
      return v1 > b1;
    }
    if (v2 !== b2) {
      return v2 > b2;
    }
    return v3 >= b3;
  }

  public getPricingTier(creditCardThreshold?: number | null): VoucherPricingTierEnum {
    if (!creditCardThreshold || creditCardThreshold <= 0) {
      return VoucherPricingTierEnum.NON_CARDED;
    }
    if (creditCardThreshold < 5000) {
      return VoucherPricingTierEnum.TIER_2K;
    }
    if (creditCardThreshold < 10000) {
      return VoucherPricingTierEnum.TIER_5K;
    }
    return VoucherPricingTierEnum.TIER_10K;
  }

  public getCustomerPricingTier(cardTier: CardTierSummaryType): VoucherPricingTier {
    const isSbmCardIssued = cardTier.sbm.cardIssued;
    const isDcbCardIssued = cardTier.dcb.cardIssued;
    const isYesBankCardIssued = cardTier.yesBank.isCardIssued;
    const isIobCardIssued = cardTier.iob.isCardIssued;

    const hasIssuedCard = isSbmCardIssued || isDcbCardIssued || isYesBankCardIssued || isIobCardIssued;

    if (!hasIssuedCard) {
      return VoucherPricingTierEnum.NON_CARDED;
    }

    if (isYesBankCardIssued) {
      return VoucherPricingTierEnum.TIER_10K;
    }

    let creditCardThreshold: number | null = null;
    if (isSbmCardIssued) {
      creditCardThreshold = cardTier.sbm.creditCardThreshold ?? 0;
    } else if (isDcbCardIssued) {
      creditCardThreshold = cardTier.dcb.creditCardThreshold ?? 0;
    } else if (isIobCardIssued) {
      creditCardThreshold = cardTier.iob.fdAmount ?? 0;
    }

    if (!creditCardThreshold || creditCardThreshold <= 0) {
      return VoucherPricingTierEnum.TIER_2K;
    }

    return this.getPricingTier(creditCardThreshold);
  }

  /**
   * Retrieves the customer's card tier summary.
   * Reads from the local CustomerCardTierCache database table first (0ms latency, zero HTTP calls).
   * Falls back to NovioApiClient.getCardTierSummary on initial cache miss and saves the result locally.
   */
  public async getCardTier(customerId: number): Promise<CardTierSummaryType> {
    const cached = await CustomerCardTierCache.query().where('customerId', customerId).first();
    if (cached && cached.cardSummary) {
      const summary = cached.cardSummary;
      const isSbmCardIssued = Boolean(summary.sbm?.cardIssued && !summary.sbm?.cardClosed);
      const isDcbCardIssued = Boolean(summary.dcb?.cardIssued && !summary.dcb?.cardClosed);
      const isYesBankCardIssued = Boolean(summary.yesBank?.isCardIssued);
      const isIobCardIssued = Boolean(summary.iob?.isCardIssued);

      return {
        sbm: {
          cardIssued: isSbmCardIssued,
          creditCardThreshold: summary.sbm?.creditCardThreshold ?? null,
        },
        dcb: {
          cardIssued: isDcbCardIssued,
          creditCardThreshold: summary.dcb?.creditCardThreshold ?? null,
        },
        yesBank: {
          isCardIssued: isYesBankCardIssued,
        },
        iob: {
          isCardIssued: isIobCardIssued,
          fdAmount: summary.iob?.fdAmount ?? null,
        },
        cardIssued: isSbmCardIssued || isDcbCardIssued || isYesBankCardIssued || isIobCardIssued,
        cardIssuedDate: cached.cardIssuedDate ? cached.cardIssuedDate.toISO() : null,
      };
    }

    // Fallback to novio-api on cold cache miss
    const freshData = await NovioApiClient.getCardTierSummary(customerId);
    try {
      await CustomerCardTierCache.updateOrCreate(
        { customerId },
        {
          customerId,
          novioCode: '',
          cardSummary: {
            sbm: {
              cardIssued: freshData.sbm.cardIssued,
              creditCardThreshold: freshData.sbm.creditCardThreshold ?? undefined,
            },
            dcb: {
              cardIssued: freshData.dcb.cardIssued,
              creditCardThreshold: freshData.dcb.creditCardThreshold ?? undefined,
            },
            yesBank: freshData.yesBank,
            iob: {
              isCardIssued: freshData.iob.isCardIssued,
              fdAmount: freshData.iob.fdAmount ?? undefined,
            },
          },
          cardIssuedDate: freshData.cardIssuedDate ? DateTime.fromISO(freshData.cardIssuedDate) : null,
        },
      );
    } catch {
      // Ignore potential race condition duplicate constraint errors
    }
    return freshData;
  }

  public getEffectivePricingTier(
    voucher: VoucherMasterV2,
    requestedPricingTier: VoucherPricingTier,
  ): VoucherPricingTier | null {
    if (this.isTierActive(voucher, requestedPricingTier)) {
      return requestedPricingTier;
    }
    if (
      requestedPricingTier !== VoucherPricingTierEnum.NON_CARDED &&
      this.isTierActive(voucher, VoucherPricingTierEnum.NON_CARDED)
    ) {
      return VoucherPricingTierEnum.NON_CARDED;
    }
    return null;
  }

  public isTierActive(voucher: VoucherMasterV2, pricingTier: VoucherPricingTier): boolean {
    const { isActiveKey } = this.tierConfig[pricingTier];
    const voucherRecord = voucher as unknown as Record<string, unknown>;
    return Boolean(voucherRecord[isActiveKey]);
  }

  public resolveVoucher(
    voucher: VoucherMasterV2,
    requestedPricingTier: VoucherPricingTier,
  ): ResolvedVoucherMasterV2Type | null {
    const effectivePricingTier = this.getEffectivePricingTier(voucher, requestedPricingTier);
    if (!effectivePricingTier) {
      return null;
    }

    const { savingsKey, amountKey, coinsKey } = this.tierConfig[effectivePricingTier];
    const voucherRecord = voucher as unknown as Record<string, unknown>;
    const resolvedCoins = voucherRecord[coinsKey];
    const nextTierAmount = this.getNextTierAmount(voucherRecord, requestedPricingTier);
    const usesCoins =
      effectivePricingTier !== VoucherPricingTierEnum.NON_CARDED &&
      typeof resolvedCoins === 'number' &&
      resolvedCoins > 0;

    return {
      id: voucher.id,
      header: voucher.header,
      subHeader: voucher.subHeader,
      brandName: voucher.brandName,
      denomination: voucher.denomination,
      isActive: voucher.isActive,
      partner: voucher.partner,
      productCode: voucher.productCode,
      uatProductCode: voucher.uatProductCode ?? '',
      title: voucher.title,
      productDescription: voucher.productDescription,
      coins: usesCoins ? (resolvedCoins as number) : 0,
      amount: Number(voucherRecord[amountKey]),
      savings: Number(voucherRecord[savingsKey]),
      logo: voucher.logo,
      termsAndConditions: voucher.termsAndConditions,
      steps: voucher.steps,
      groupId: voucher.groupId,
      redemptionLink: voucher.redemptionLink,
      taxAndCharges: voucher.taxAndCharges ?? 0,
      voucherBanner: voucher.voucherBanner,
      voucherCardBanner: voucher.voucherCardBanner ?? voucher.voucherBanner,
      category: voucher.category,
      order: voucher.order,
      costToCredilio: voucher.costToCredilio,
      monthlyDenominationRedemptionLimit: voucher.monthlyDenominationRedemptionLimit,
      pricingTier: effectivePricingTier,
      requestedPricingTier,
      nextTierAmount,
      usesCoins,
      sourceVersion: 'v2',
    };
  }

  private getNextTierAmount(
    voucherRecord: Record<string, unknown>,
    requestedPricingTier: VoucherPricingTier,
  ): number | undefined {
    if (requestedPricingTier === VoucherPricingTierEnum.NON_CARDED) {
      return Number(voucherRecord.amount2K);
    }
    if (
      requestedPricingTier === VoucherPricingTierEnum.TIER_2K ||
      requestedPricingTier === VoucherPricingTierEnum.TIER_5K
    ) {
      return Number(voucherRecord.amount10K);
    }
    return undefined;
  }
}

export default new VoucherPricingService();
