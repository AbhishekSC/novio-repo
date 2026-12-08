import UnProcessableException from 'App/Exceptions/UnProcessableException';
import VoucherMaster from 'App/Models/VoucherMaster';
import VoucherMasterV2 from 'App/Models/VoucherMasterV2';
import Mobile from 'App/Models/Mobile';
import Customer from 'App/Models/Customer';
import CustomerWalletService from './CustomerWalletService';
import { ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import CustomerService from './CustomerService';
import NonCardedCustomerCtaService from './NonCardedCustomerCtaService';
import { RedemptionDetailsType } from 'App/Models/CustomerReward';
import RewardServiceVoucherClient from './RewardServiceVoucherClient';
import { DateTime } from 'luxon';
import RewardsService from './RewardsService';
import Utils from 'App/Utils/Utils';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';
import { AirpayScreenEnum } from 'Contracts/enums/Airpay';
import { CustomerScreenEnum, DiscoveryScreenSelectedLenderEnum } from 'Contracts/enums/Customer';
import VoucherPricingService, {
  ResolvedVoucherMasterV2Type,
  VoucherPricingTier,
  VoucherPricingTierEnum,
} from './VoucherPricingService';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';
import RewardBrandOffersService, { RewardBrandOffersCtaActionType } from './RewardBrandOffersService';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

export type VoucherDetailsType = ModelAttributes<VoucherMaster> & {
  promotionalCoin: number;
  normalCoin: number;
  isSelected: boolean;
  haveNovioCard: boolean;
  showTierUpgradeComponent: boolean;
  canRedeem: boolean;
  remark?: string;
  ctaText: string;
  ctaAction: {
    screen: RegistrationScreenEnum | AirpayScreenEnum;
  };
  ctaSection?: VoucherDetailsTierUpgradeSectionType[] | null;
  nonCardOffer?: VoucherNonCardOfferType | null;
  cardUpgradeOffer?: VoucherCardUpgradeOfferType | null;
};

type VoucherTierUpgradeActionType = {
  screen: RegistrationScreenEnum | CustomerScreenEnum | AirpayScreenEnum | null;
  target?: OfferBannerTargetEnum;
  mode?: string;
  event?: {
    eventName: 'button_clicked' | 'banner_clicked';
    analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'];
    eventProperties: {
      buttonName: string;
    } & Record<string, unknown>;
  };
};

type VoucherCardProviderType = 'sbm' | 'dcb' | 'yesbank' | 'iob' | null;

export type VoucherDetailsTierUpgradeSectionType = {
  ctaText: string;
  highlighted?: boolean;
  ctaAction: RewardBrandOffersCtaActionType;
};

export type VoucherNonCardOfferType = {
  title: string;
  priceText: string;
  highlightColor: string;
  priceValue: number;
  cardImageUrl: string;
  features: string[];
};

export type VoucherCardUpgradeOfferType = {
  title: string;
  highlightColor: string;
  upgradeMessage: string;
  nextTierAmount: number;
  requiredFdAmount: number;
};

// Keep for backwards compatibility, same as VoucherDetailsType now
export type DiscoveryVoucherDetailsType = VoucherDetailsType;

export type PurchasedVoucherDetailsType = {
  voucherDetails: ModelAttributes<VoucherMaster>;
  promotionalCoins: number;
  coins: number;
  redemptionDetails?: Partial<{
    edenredDetails: RedemptionDetailsType;
    qwikCilverDetails: { label: string; value: string }[];
    hubbleDetails: { label: string; value: string }[];
  }>;
  rewardId: number;
};

class VoucherMasterService {
  private static readonly VOUCHER_SAVINGS_DOUBLE_PRECISION_VERSION = '1.9.1';

  public static readonly VOUCHER_MASTER_V2_APP_VERSION = Utils.VOUCHER_MASTER_V2_APP_VERSION;

  public async getDiscoveryVoucherDetails(
    voucherId: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _discoveryToken: string,
    appVersion?: string,
  ): Promise<VoucherDetailsType[]> {
    const voucher = await VoucherMaster.findOneBy({ id: voucherId });

    if (!voucher) {
      throw new UnProcessableException('Voucher not found');
    }

    const relatedVouchers = await this.getRelatedVouchersByGroup(voucher.groupId);

    // For discovery users, use static promo coins
    const staticPromoCoins = Utils.DISCOVERY_USER_STATIC_PROMO_COINS;

    return relatedVouchers.map((v) => {
      const canRedeem = staticPromoCoins >= v.coins;
      const voucherData = this.formatVoucherForAppVersion(v.toObject() as ModelAttributes<VoucherMaster>, appVersion);

      return {
        ...voucherData,
        promotionalCoin: canRedeem ? v.coins : 0,
        normalCoin: 0,
        isSelected: v.id === voucherId,
        haveNovioCard: false,
        showTierUpgradeComponent: false,
        canRedeem: false, // Discovery users cannot redeem - must sign up first
        remark: 'Sign up to redeem your voucher',
        ctaText: 'Get novio Card now',
        ctaAction: {
          screen: RegistrationScreenEnum.ONBOARDING_MOBILE_SCREEN,
        },
        dynamicCta: {
          type: 'STICKY_TRANSPARENT_BUTTON',
          order: 13,
          data: {
            bgGradiant: '#FFBD72,#E08D2E',
            items: [
              {
                title: 'Get novio Card now',
                action: {
                  event: {
                    eventName: 'button_clicked',
                    analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'],
                    eventProperties: {
                      buttonName: 'Get novio Card now',
                    },
                  },
                  canPop: true,
                  screen: 'ONBOARDING_MOBILE_SCREEN',
                  target: 'INAPP',
                  nextScreen: CustomerScreenEnum.CUSTOMER_DASHBOARD,
                  discoveryScreenSelectedLender: DiscoveryScreenSelectedLenderEnum.AUTO,
                  next_screen_target: 'INAPP',
                },
                order: 1,
              },
            ],
          },
        },
      };
    });
  }

  public async getDiscoveryVoucherDetailsV2(
    voucherId: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _discoveryToken: string,
    appVersion?: string,
  ): Promise<VoucherDetailsType[]> {
    const voucher = await VoucherMasterV2.findOneBy({ id: voucherId });

    if (!voucher) {
      throw new UnProcessableException('Voucher not found');
    }

    const relatedVouchers = await this.getRelatedVouchersByGroupV2(voucher.groupId);

    return Promise.all(
      relatedVouchers.map(async (relatedVoucher) => {
        const resolvedVoucher = VoucherPricingService.resolveVoucher(relatedVoucher, VoucherPricingTierEnum.NON_CARDED);

        if (!resolvedVoucher) {
          return null;
        }

        const voucherData = this.formatVoucherForAppVersion(
          resolvedVoucher,
          appVersion,
        ) as ModelAttributes<VoucherMaster>;
        const tierUpgradeSection = await this.getVoucherDetailsTierUpgradeSection({
          pricingTier: VoucherPricingTierEnum.NON_CARDED,
          voucher: relatedVoucher,
          isDiscoveryUser: true,
          appVersion,
        });
        return {
          ...voucherData,
          promotionalCoin: 0,
          normalCoin: 0,
          isSelected: relatedVoucher.id === voucherId,
          haveNovioCard: false,
          showTierUpgradeComponent: true,
          canRedeem: false,
          ctaSection: tierUpgradeSection,
          nonCardOffer:
            tierUpgradeSection && tierUpgradeSection.length > 1 ? this.getNonCardOffer(relatedVoucher) : null,
          cardUpgradeOffer: null,
        };
      }),
    ).then((results) => results.filter(Boolean) as VoucherDetailsType[]);
  }

  public async getVoucherDetails(
    voucherId: string,
    authUser: Mobile,
    appVersion?: string,
  ): Promise<VoucherDetailsType[]> {
    const voucher = await VoucherMaster.findOneBy({ id: voucherId });
    const excludeTravelCoin = true;
    if (!voucher) {
      throw new UnProcessableException('Voucher not found');
    }

    // 2. Run independent queries in parallel for better performance
    const [customer, relatedVouchers, rewardsSummary, currentMonthRedeemedDenominationAmount] = await Promise.all([
      this.getCustomerWithLeadDetails(authUser),
      this.getRelatedVouchersByGroup(voucher.groupId),
      CustomerWalletService.getCustomerRewardsSummary(authUser.customerId, excludeTravelCoin),
      RewardsService.getCurrentMonthRedeemedDenominationAmount(authUser.customerId, voucher.brandName),
    ]);

    const currentMonthRedeemedDenominationAmountValue =
      Number(currentMonthRedeemedDenominationAmount) + Number(voucher.denomination);

    // 3. Calculate voucher status (CPU-bound, no I/O)
    const vouchersWithStatus = this.buildVouchersWithStatus({
      relatedVouchers,
      rewardsSummary,
      currentMonthRedeemedDenominationAmount: currentMonthRedeemedDenominationAmountValue,
      brandName: voucher.brandName,
      selectedVoucherId: voucherId,
      cardIssuedDate:
        (customer?.customerSbmLeadDetails?.cardIssuedDate as DateTime) ||
        (customer?.customerDcbLeadDetails?.cardIssuedDate as DateTime) ||
        (customer?.customerYesBankLeadDetails?.cardIssuedDate as DateTime),
      cardIssued:
        (customer?.customerSbmLeadDetails?.cardIssued && !customer?.customerSbmSummary?.cardClosed) ||
        (customer?.customerDcbLeadDetails?.cardIssued && !customer?.customerDcbSummary?.cardClosed) ||
        customer?.customerYesBankLeadDetails?.isCardIssued,
      appVersion,
    });

    return vouchersWithStatus;
  }

  public async getVoucherDetailsV2(
    voucherId: string,
    authUser: Mobile,
    appVersion?: string,
    simBindingSignature?: string,
  ): Promise<VoucherDetailsType[]> {
    const voucher = await VoucherMasterV2.findOneBy({ id: voucherId });
    const excludeTravelCoin = true;

    if (!voucher) {
      throw new UnProcessableException('Voucher not found');
    }

    const [customer, relatedVouchers, rewardsSummary, currentMonthRedeemedDenominationAmount, iobCustomerDetail] =
      await Promise.all([
        this.getCustomerWithLeadDetails(authUser),
        this.getRelatedVouchersByGroupV2(voucher.groupId),
        CustomerWalletService.getCustomerRewardsSummary(authUser.customerId, excludeTravelCoin),
        RewardsService.getCurrentMonthRedeemedDenominationAmount(authUser.customerId, voucher.brandName),
        IobCustomerDetail.findOneBy({ customerId: authUser.customerId }),
      ]);

    const customerSbmLeadDetails = customer?.customerSbmLeadDetails;
    const customerDcbLeadDetails = customer?.customerDcbLeadDetails;
    const customerYesBankLeadDetails = customer?.customerYesBankLeadDetails;
    const customerIobLeadDetails = iobCustomerDetail ? { cardIssued: iobCustomerDetail.cardIssued } : null;

    const cardProvider = this.getVoucherCardProvider({
      customerSbmLeadDetails,
      customerDcbLeadDetails,
      customerYesBankLeadDetails,
      customerIobLeadDetails,
      customerSbmSummary: customer?.customerSbmSummary,
      customerDcbSummary: customer?.customerDcbSummary,
    });
    const pricingTier =
      cardProvider === null
        ? VoucherPricingTierEnum.NON_CARDED
        : VoucherPricingService.getCustomerPricingTier({
            customerSbmLeadDetails,
            customerDcbLeadDetails,
            customerYesBankLeadDetails,
            customerSbmSummary: customer?.customerSbmSummary,
            customerDcbSummary: customer?.customerDcbSummary,
            customerIobLeadDetails: iobCustomerDetail
              ? { isCardIssued: iobCustomerDetail.cardIssued, fdAmount: iobCustomerDetail.meta?.fdAmount }
              : null,
          });
    const currentMonthRedeemedDenominationAmountValue =
      Number(currentMonthRedeemedDenominationAmount) + Number(voucher.denomination);

    return this.buildV2VouchersWithStatus({
      relatedVouchers,
      pricingTier,
      cardProvider,
      customer,
      rewardsSummary,
      currentMonthRedeemedDenominationAmount: currentMonthRedeemedDenominationAmountValue,
      brandName: voucher.brandName,
      selectedVoucherId: voucherId,
      cardIssuedDate:
        (customerSbmLeadDetails?.cardIssuedDate as DateTime) ||
        (customerDcbLeadDetails?.cardIssuedDate as DateTime) ||
        (customerYesBankLeadDetails?.cardIssuedDate as DateTime) ||
        (iobCustomerDetail?.cardIssuedDate as DateTime),
      cardIssued:
        (customerSbmLeadDetails?.cardIssued && !customer?.customerSbmSummary?.cardClosed) ||
        (customerDcbLeadDetails?.cardIssued && !customer?.customerDcbSummary?.cardClosed) ||
        customerYesBankLeadDetails?.isCardIssued ||
        !!iobCustomerDetail?.cardIssued,
      appVersion,
      simBindingSignature,
    });
  }

  /**
   * Get customer with SBM details preloaded
   */
  private async getCustomerWithLeadDetails(
    authUser: Mobile,
  ): Promise<Awaited<ReturnType<typeof CustomerService.getCustomer>>> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    await CustomerService.loadCustomerDetails(customer);
    return customer;
  }

  /**
   * Get related vouchers by group ID, ordered by denomination
   */
  private async getRelatedVouchersByGroup(groupId: string): Promise<VoucherMaster[]> {
    return VoucherMaster.query().where('groupId', groupId).andWhere('isActive', true).orderBy('denomination', 'asc');
  }

  private async getRelatedVouchersByGroupV2(groupId: string): Promise<VoucherMasterV2[]> {
    return VoucherMasterV2.query().where('groupId', groupId).andWhere('isActive', true).orderBy('denomination', 'asc');
  }

  /**
   * Build vouchers with eligibility status and coin calculations
   * Pure function - no I/O operations
   */
  private buildVouchersWithStatus(params: {
    relatedVouchers: VoucherMaster[];
    currentMonthRedeemedDenominationAmount: number;
    brandName: string;
    rewardsSummary: {
      coins: number;
      promoCoins: number;
      previousMonthEarnedCoins: number;
      currentMonthCoinSpent: number;
    };
    selectedVoucherId: string;
    cardIssuedDate: DateTime;
    cardIssued: boolean;
    appVersion?: string;
  }): VoucherDetailsType[] {
    const {
      relatedVouchers,
      rewardsSummary,
      selectedVoucherId,
      cardIssuedDate,
      cardIssued,
      currentMonthRedeemedDenominationAmount,
      brandName,
      appVersion,
    } = params;
    const { coins, promoCoins, previousMonthEarnedCoins, currentMonthCoinSpent } = rewardsSummary;
    const currentBalance = coins + promoCoins;

    return relatedVouchers.map((voucher) => {
      const { promoUsed, normalUsed } = this.calculateCoinUsage({
        requiredCoins: voucher.coins,
        currentBalance,
        promoCoins,
        normalCoins: coins,
      });

      const eligibilityCheck = CustomerWalletService.getRewardsEligibleMessage({
        currentBalance,
        requiredCoins: voucher.coins,
        currentMonthRedeemedDenominationAmount: currentMonthRedeemedDenominationAmount,
        monthlyDenominationRedemptionLimit: voucher.monthlyDenominationRedemptionLimit,
        brandName,
        previousMonthEarnedCoins,
        currentMonthCoinSpent,
        cardIssuedDate,
        cardIssued,
        appVersion,
      });

      const voucherData = this.formatVoucherForAppVersion(
        voucher.toObject() as ModelAttributes<VoucherMaster>,
        appVersion,
      );

      return {
        ...voucherData,
        promotionalCoin: promoUsed,
        normalCoin: normalUsed,
        isSelected: voucher.id === selectedVoucherId,
        haveNovioCard: cardIssued,
        showTierUpgradeComponent: false,
        ...eligibilityCheck,
        ctaText: 'Slide to Pay',
        ctaAction: {
          screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN,
        },
      };
    });
  }

  private async buildV2VouchersWithStatus(params: {
    relatedVouchers: VoucherMasterV2[];
    pricingTier: VoucherPricingTier;
    cardProvider: VoucherCardProviderType;
    customer?: Customer;
    currentMonthRedeemedDenominationAmount: number;
    brandName: string;
    rewardsSummary: {
      coins: number;
      promoCoins: number;
      previousMonthEarnedCoins: number;
      currentMonthCoinSpent: number;
    };
    selectedVoucherId: string;
    cardIssuedDate: DateTime;
    cardIssued: boolean;
    appVersion?: string;
    simBindingSignature?: string;
  }): Promise<VoucherDetailsType[]> {
    const {
      relatedVouchers,
      pricingTier,
      cardProvider,
      customer,
      rewardsSummary,
      selectedVoucherId,
      cardIssuedDate,
      cardIssued,
      currentMonthRedeemedDenominationAmount,
      brandName,
      appVersion,
      simBindingSignature,
    } = params;
    const { coins, promoCoins, previousMonthEarnedCoins, currentMonthCoinSpent } = rewardsSummary;
    const currentBalance = pricingTier === VoucherPricingTierEnum.NON_CARDED ? 0 : coins + promoCoins;
    const hideFdUnder10kUpgrade =
      cardProvider === 'yesbank' ||
      cardProvider === 'iob' ||
      VoucherPricingService.shouldHideFdUnder10kUpgrade(pricingTier, customer?.meta?.userCategory);

    return Promise.all(
      relatedVouchers.map(async (voucher) => {
        let resolvedVoucher = VoucherPricingService.resolveVoucher(voucher, pricingTier);

        if (!resolvedVoucher) {
          return null;
        }

        const cardUpgradeOfferNextTierAmount = resolvedVoucher.nextTierAmount;

        if (
          pricingTier !== VoucherPricingTierEnum.NON_CARDED &&
          resolvedVoucher.usesCoins &&
          currentBalance < resolvedVoucher.coins
        ) {
          const nonCardedResolvedVoucher = VoucherPricingService.resolveVoucher(
            voucher,
            VoucherPricingTierEnum.NON_CARDED,
          );

          if (nonCardedResolvedVoucher) {
            resolvedVoucher = nonCardedResolvedVoucher;
          }
        }

        const coinUsage = resolvedVoucher.usesCoins
          ? this.calculateCoinUsage({
              requiredCoins: resolvedVoucher.coins,
              currentBalance,
              promoCoins,
              normalCoins: coins,
            })
          : { promoUsed: 0, normalUsed: 0 };

        const eligibilityCheck = resolvedVoucher.usesCoins
          ? CustomerWalletService.getRewardsEligibleMessage({
              currentBalance,
              requiredCoins: resolvedVoucher.coins,
              currentMonthRedeemedDenominationAmount,
              monthlyDenominationRedemptionLimit: resolvedVoucher.monthlyDenominationRedemptionLimit,
              brandName,
              previousMonthEarnedCoins,
              currentMonthCoinSpent,
              cardIssuedDate,
              cardIssued,
              appVersion,
            })
          : this.getNonCardedVoucherEligibility({
              currentMonthRedeemedDenominationAmount,
              monthlyDenominationRedemptionLimit: resolvedVoucher.monthlyDenominationRedemptionLimit,
              brandName,
            });

        const voucherData = this.formatVoucherForAppVersion(
          resolvedVoucher,
          appVersion,
        ) as ModelAttributes<VoucherMaster>;
        const tierUpgradeSection = await this.getVoucherDetailsTierUpgradeSection({
          pricingTier,
          voucher,
          cardProvider,
          customer,
          payAmountText: this.formatVoucherCtaAmount(resolvedVoucher.amount),
          simBindingSignature,
          appVersion,
        });
        return {
          ...voucherData,
          promotionalCoin: coinUsage.promoUsed,
          normalCoin: coinUsage.normalUsed,
          isSelected: voucher.id === selectedVoucherId,
          haveNovioCard: pricingTier !== VoucherPricingTierEnum.NON_CARDED,
          showTierUpgradeComponent: this.shouldShowTierUpgradeSection(pricingTier, hideFdUnder10kUpgrade),
          ctaSection: tierUpgradeSection,
          nonCardOffer:
            pricingTier === VoucherPricingTierEnum.NON_CARDED && tierUpgradeSection && tierUpgradeSection?.length > 1
              ? this.getNonCardOffer(voucher)
              : null,
          cardUpgradeOffer:
            (pricingTier === VoucherPricingTierEnum.TIER_2K || pricingTier === VoucherPricingTierEnum.TIER_5K) &&
            !hideFdUnder10kUpgrade &&
            cardUpgradeOfferNextTierAmount
              ? this.getCardUpgradeOffer(cardUpgradeOfferNextTierAmount)
              : null,
          ...eligibilityCheck,
        };
      }),
    ).then((results) => results.filter(Boolean) as VoucherDetailsType[]);
  }

  private async getVoucherDetailsTierUpgradeSection(params: {
    pricingTier: VoucherPricingTier;
    voucher: VoucherMasterV2;
    cardProvider?: VoucherCardProviderType;
    customer?: Customer;
    isDiscoveryUser?: boolean;
    payAmountText?: string;
    simBindingSignature?: string;
    appVersion?: string;
  }): Promise<VoucherDetailsTierUpgradeSectionType[] | null> {
    const appVersion = params?.appVersion;
    const { pricingTier, voucher, cardProvider, customer, isDiscoveryUser, payAmountText, simBindingSignature } =
      params;
    const amount5K = this.getFormattedVoucherTierAmount(voucher, VoucherPricingTierEnum.TIER_5K);
    const amount10K = this.getFormattedVoucherTierAmount(voucher, VoucherPricingTierEnum.TIER_10K);
    const currentTierAmount = payAmountText || this.getFormattedVoucherTierAmount(voucher, pricingTier);
    const novioCtaAction = await this.getNonCardedCustomerCtaAction(customer, appVersion);
    const hideFdUnder10kUpgrade =
      cardProvider === 'yesbank' ||
      cardProvider === 'iob' ||
      VoucherPricingService.shouldHideFdUnder10kUpgrade(pricingTier, customer?.meta?.userCategory);
    switch (pricingTier) {
      case VoucherPricingTierEnum.NON_CARDED:
        return isDiscoveryUser
          ? [
              {
                ctaText: `Get novio Card to pay ${amount10K}`,
                highlighted: true,
                ctaAction: {
                  screen: RegistrationScreenEnum.ONBOARDING_MOBILE_SCREEN,
                  canPop: true,
                  target: OfferBannerTargetEnum.INAPP,
                  nextScreen: CustomerScreenEnum.CUSTOMER_DASHBOARD,
                  discoveryScreenSelectedLender: DiscoveryScreenSelectedLenderEnum.AUTO,
                  nextScreenTarget: OfferBannerTargetEnum.INAPP,
                },
              },
              {
                ctaText: `Pay ${currentTierAmount}`,
                ctaAction: {
                  screen: RegistrationScreenEnum.ONBOARDING_MOBILE_SCREEN,
                  target: OfferBannerTargetEnum.INAPP,
                  nextScreen: CustomerScreenEnum.REWARDS_VOUCHER_PRE_PAYMENT_DETAIL_SCREEN,
                  nextScreenTarget: OfferBannerTargetEnum.INAPP,
                },
              },
            ]
          : novioCtaAction
          ? [
              {
                ctaText: `Get novio Card to pay ${amount10K}`,
                highlighted: true,
                ctaAction: novioCtaAction,
              },
              {
                ctaText: `Pay ${currentTierAmount}`,
                ctaAction: {
                  screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN,
                },
              },
            ]
          : [
              {
                ctaText: `Pay ${currentTierAmount}`,
                ctaAction: {
                  screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN,
                },
              },
            ];
      case VoucherPricingTierEnum.TIER_2K:
        if (hideFdUnder10kUpgrade) {
          return [
            {
              ctaText: `Pay ${currentTierAmount}`,
              highlighted: true,
              ctaAction: {
                screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN,
              },
            },
          ];
        }
        if (customer) {
          await CustomerService.loadCustomerDetails(customer);
        }
        const ctaAction = await RewardBrandOffersService.getUpgradeLimitCtaAction(
          customer,
          simBindingSignature,
          'VOUCHER',
        );
        return [
          {
            ctaText: `Upgrade for ${amount5K}`,
            highlighted: true,
            ctaAction: ctaAction,
          },
          {
            ctaText: `Pay ${currentTierAmount}`,
            ctaAction: {
              screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN,
            },
          },
        ];
      case VoucherPricingTierEnum.TIER_5K:
        if (hideFdUnder10kUpgrade) {
          return [
            {
              ctaText: `Pay ${currentTierAmount}`,
              highlighted: true,
              ctaAction: {
                screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN,
              },
            },
          ];
        }

        return [
          {
            ctaText: `Upgrade for ${amount10K}`,
            highlighted: true,
            ctaAction: await RewardBrandOffersService.getUpgradeLimitCtaAction(
              customer,
              simBindingSignature,
              'VOUCHER',
            ),
          },
          {
            ctaText: `Pay ${currentTierAmount}`,
            ctaAction: {
              screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN,
            },
          },
        ];
      case VoucherPricingTierEnum.TIER_10K:
        return [
          {
            ctaText: `Pay ${currentTierAmount}`,
            highlighted: true,
            ctaAction: {
              screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN,
            },
          },
        ];
      default:
        return null;
    }
  }

  private getVoucherCardProvider(params: {
    customerSbmLeadDetails?: { cardIssued?: boolean } | null;
    customerDcbLeadDetails?: { cardIssued?: boolean } | null;
    customerYesBankLeadDetails?: { isCardIssued?: boolean } | null;
    customerIobLeadDetails?: { cardIssued?: boolean } | null;
    customerSbmSummary?: { cardClosed?: boolean } | null;
    customerDcbSummary?: { cardClosed?: boolean } | null;
  }): VoucherCardProviderType {
    if (params.customerYesBankLeadDetails?.isCardIssued) {
      return 'yesbank';
    }

    if (params.customerSbmLeadDetails?.cardIssued && !params.customerSbmSummary?.cardClosed) {
      return 'sbm';
    }

    if (params.customerDcbLeadDetails?.cardIssued && !params.customerDcbSummary?.cardClosed) {
      return 'dcb';
    }

    if (params.customerIobLeadDetails?.cardIssued) {
      return 'iob';
    }

    return null;
  }

  private async getNonCardedCustomerCtaAction(
    customer?: Customer,
    appVersion?: string,
  ): Promise<VoucherTierUpgradeActionType | null> {
    if (customer) {
      return await NonCardedCustomerCtaService.getApplyNowCtaAction(customer, 'DEFAULT', appVersion);
    }

    return {
      screen: CustomerScreenEnum.CUSTOMER_DASHBOARD,
    };
  }

  private getNonCardOffer(voucher: VoucherMasterV2): VoucherNonCardOfferType {
    return {
      title: 'Or with ### novio Card',
      priceText: `Get at ###₹${Number(voucher.amount10K).toLocaleString('en-IN')}###`,
      highlightColor: '#08C270',
      priceValue: Number(voucher.amount10K),
      cardImageUrl: 'https://cdn.novio.in/static/rewards/novio-purple-card-2.png',
      features: ['Lifetime free', '5% rewards on UPI', 'Instant cashback'],
    };
  }

  private getCardUpgradeOffer(nextTierAmount: number): VoucherCardUpgradeOfferType {
    return {
      title: `Get this voucher at just ###₹${Number(nextTierAmount).toLocaleString('en-IN')}### with novio Card`,
      highlightColor: '#08C270',
      upgradeMessage: 'Upgrade to ₹10,000 FD to unlock this offer',
      nextTierAmount,
      requiredFdAmount: 10000,
    };
  }

  private shouldShowTierUpgradeSection(pricingTier: VoucherPricingTier, hideFdUnder10kUpgrade = false): boolean {
    return pricingTier !== VoucherPricingTierEnum.TIER_10K && !hideFdUnder10kUpgrade;
  }

  private getFormattedVoucherTierAmount(voucher: VoucherMasterV2, pricingTier: VoucherPricingTier): string {
    switch (pricingTier) {
      case VoucherPricingTierEnum.NON_CARDED:
        return this.formatVoucherCtaAmount(voucher.amountNonCarded);
      case VoucherPricingTierEnum.TIER_2K:
        return this.formatVoucherCtaAmount(voucher.amount2K);
      case VoucherPricingTierEnum.TIER_5K:
        return this.formatVoucherCtaAmount(voucher.amount5K);
      case VoucherPricingTierEnum.TIER_10K:
      default:
        return this.formatVoucherCtaAmount(voucher.amount10K);
    }
  }

  private formatVoucherCtaAmount(amount?: number | null): string {
    return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
  }

  /**
   * Calculate promotional and normal coin usage for a voucher
   * Pure function - no I/O operations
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

  private getNonCardedVoucherEligibility(params: {
    currentMonthRedeemedDenominationAmount: number;
    monthlyDenominationRedemptionLimit: number;
    brandName: string;
  }): { remark?: string; canRedeem: boolean } {
    const { currentMonthRedeemedDenominationAmount, monthlyDenominationRedemptionLimit, brandName } = params;

    if (currentMonthRedeemedDenominationAmount > monthlyDenominationRedemptionLimit) {
      return {
        canRedeem: false,
        remark: `You have already reached the monthly redemption limit for ${brandName}`,
      };
    }

    return { canRedeem: true };
  }

  // Migrated to novio-reward-service — none of this operation's logic ever
  // depended on anything only customer-api owns (Payment, Auth), so
  // reward-service now owns it end to end: the CustomerReward lookup,
  // partner-specific redemption-details formatting, coin breakdown, latest
  // banner/logo, and app-version formatting. This method is now a pure
  // delegate — RewardServiceVoucherClient.getPurchasedDetails() returns the
  // fully-assembled response as-is, nothing is reprocessed here.
  public async getPurchasedVoucherDetails(
    transactionId: number,
    user: Mobile,
    appVersion?: string,
  ): Promise<PurchasedVoucherDetailsType> {
    const result = await RewardServiceVoucherClient.getPurchasedDetails(user.customerId, transactionId, appVersion);

    if (!result) {
      throw new UnProcessableException('No reward found for this transaction');
    }

    return result;
  }


  private formatVoucherForAppVersion(
    voucherData: ModelAttributes<VoucherMaster> | ResolvedVoucherMasterV2Type,
    appVersion?: string,
  ): ModelAttributes<VoucherMaster> | ResolvedVoucherMasterV2Type {
    const shouldTypecastToInteger = !Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      VoucherMasterService.VOUCHER_SAVINGS_DOUBLE_PRECISION_VERSION,
    );

    if (shouldTypecastToInteger) {
      const formattedData = { ...voucherData };

      if (typeof formattedData.savings === 'number') {
        formattedData.savings = Math.floor(formattedData.savings);
      }

      if (typeof formattedData.costToCredilio === 'number') {
        formattedData.costToCredilio = Math.floor(formattedData.costToCredilio);
      }

      return formattedData;
    }

    return voucherData;
  }
}

export default new VoucherMasterService();
