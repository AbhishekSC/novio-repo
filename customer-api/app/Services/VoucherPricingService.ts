import { ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import VoucherMaster from 'App/Models/VoucherMaster';
import VoucherMasterV2 from 'App/Models/VoucherMasterV2';
import Utils from 'App/Utils/Utils';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';

export enum VoucherPricingTierEnum {
  NON_CARDED = 'nonCarded',
  TIER_2K = '2K',
  TIER_5K = '5K',
  TIER_10K = '10K',
}

export type VoucherPricingTier = VoucherPricingTierEnum;

type CustomerPricingTierParams = {
  customerSbmLeadDetails?: { cardIssued?: boolean; creditCardThreshold?: number | null } | null;
  customerDcbLeadDetails?: { cardIssued?: boolean; creditCardThreshold?: number | null } | null;
  customerYesBankLeadDetails?: { isCardIssued?: boolean } | null;
  customerIobLeadDetails?: { isCardIssued: boolean; fdAmount?: number } | null;
  customerSbmSummary: { cardClosed?: boolean } | null;
  customerDcbSummary: { cardClosed?: boolean } | null;
};

export type ResolvedVoucherMasterV2Type = ModelAttributes<VoucherMaster> & {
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
    return Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.VOUCHER_MASTER_V2_APP_VERSION);
  }

  public shouldHideFdUnder10kUpgrade(pricingTier: VoucherPricingTier, userCategory?: UserCategoryEnum | null): boolean {
    const isYesBankNonIssuedCategory =
      !!userCategory &&
      [UserCategoryEnum.YES_BANK_NEW_USER, UserCategoryEnum.YES_BANK_INTERMEDIATE_USER].includes(userCategory);

    if (!isYesBankNonIssuedCategory) {
      return false;
    }

    return pricingTier === VoucherPricingTierEnum.TIER_2K || pricingTier === VoucherPricingTierEnum.TIER_5K;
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

  public getCustomerPricingTier(params: CustomerPricingTierParams): VoucherPricingTier {
    const {
      customerSbmLeadDetails,
      customerDcbLeadDetails,
      customerYesBankLeadDetails,
      customerIobLeadDetails,
      customerSbmSummary,
      customerDcbSummary,
    } = params;
    const isSbmCardIssued = customerSbmLeadDetails?.cardIssued && customerSbmSummary && !customerSbmSummary?.cardClosed;
    const isDcbCardIssued = customerDcbLeadDetails?.cardIssued && customerDcbSummary && !customerDcbSummary?.cardClosed;
    const isYesBankCardIssued = customerYesBankLeadDetails?.isCardIssued;
    const isIobCardIssued = customerIobLeadDetails?.isCardIssued;

    const hasIssuedCard = isSbmCardIssued || isDcbCardIssued || isYesBankCardIssued || isIobCardIssued;

    if (!hasIssuedCard) {
      return VoucherPricingTierEnum.NON_CARDED;
    }

    if (isYesBankCardIssued) {
      return VoucherPricingTierEnum.TIER_10K;
    }

    let creditCardThreshold: number | null = null;
    if (isSbmCardIssued) {
      creditCardThreshold = customerSbmLeadDetails?.creditCardThreshold ?? 0;
    } else if (isDcbCardIssued) {
      creditCardThreshold = customerDcbLeadDetails?.creditCardThreshold ?? 0;
    } else if (isIobCardIssued) {
      creditCardThreshold = customerIobLeadDetails?.fdAmount ?? 0;
    }

    if (!creditCardThreshold || creditCardThreshold <= 0) {
      return VoucherPricingTierEnum.TIER_2K;
    }

    return this.getPricingTier(creditCardThreshold);
  }

  public getEffectivePricingTier(
    voucher: VoucherMasterV2 | ModelAttributes<VoucherMasterV2>,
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

  public isTierActive(
    voucher: VoucherMasterV2 | ModelAttributes<VoucherMasterV2>,
    pricingTier: VoucherPricingTier,
  ): boolean {
    const { isActiveKey } = this.tierConfig[pricingTier];
    const voucherRecord = voucher as unknown as Record<string, unknown>;
    return Boolean(voucherRecord[isActiveKey]);
  }

  public resolveVoucher(
    voucher: VoucherMasterV2 | ModelAttributes<VoucherMasterV2>,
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
      partner: voucher.partner as ModelAttributes<VoucherMaster>['partner'],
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
    } as ResolvedVoucherMasterV2Type;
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
