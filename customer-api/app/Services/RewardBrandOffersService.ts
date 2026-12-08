import Mobile from 'App/Models/Mobile';
import Customer from 'App/Models/Customer';
import CustomerService from './CustomerService';
import NonCardedCustomerCtaService from './NonCardedCustomerCtaService';
import VoucherPricingService, { VoucherPricingTier, VoucherPricingTierEnum } from './VoucherPricingService';
import CustomerSpenseService from './CustomerSpenseService';
import DcbSpenseService from './DcbSpenseService';
import { AirpayScreenEnum } from 'Contracts/enums/Airpay';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';
import { CustomerScreenEnum, DiscoveryScreenSelectedLenderEnum } from 'Contracts/enums/Customer';
import { SpenseModuleEnum } from 'Contracts/enums/SbmSpense';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import SbmScreenResolver from 'App/Utils/SbmScreenResolver';
import { LenderEnum } from 'Contracts/enums/Lender';

export type RewardBrandOfferType = {
  id: string;
  voucher: string;
  amountMonthly: number;
  amountAnnually: number;
  currentDiscount: number;
  with5K: number | null;
  with10K: number | null;
  extraSavings: number;
  order: number;
  savings: number;
};

export type RewardBrandOffersColumnType = {
  key: 'brand' | 'current_discount' | 'novio_discount' | 'extra_savings';
  label: string;
};

export type RewardBrandOffersRowType = {
  data: {
    brand: string;
    current_discount: string;
    novio_discount: string;
    extra_savings: string;
  };
};

export type RewardBrandOffersCtaActionType = {
  screen: AirpayScreenEnum | RegistrationScreenEnum | CustomerScreenEnum | null;
  target?: OfferBannerTargetEnum | '';
  targetUrl?: string;
  canPop?: boolean;
  nextScreen?: CustomerScreenEnum;
  nextScreenTarget?: OfferBannerTargetEnum | '';
  discoveryScreenSelectedLender?: DiscoveryScreenSelectedLenderEnum | LenderEnum | null;
  mode?: string;
  event?: {
    eventName: string;
    analyticsTools: string[];
    eventProperties: {
      buttonName: string;
    };
  };
};

export type RewardBrandOffersResponseType = {
  title: string;
  columns: RewardBrandOffersColumnType[];
  rows: RewardBrandOffersRowType[];
  ctaText: string;
  ctaAction: RewardBrandOffersCtaActionType;
};

type UpgradeLimitCtaSourceType = 'VOUCHER' | 'REWARD_BRAND_OFFERS' | 'NOVIO_SCORE';

type CardedBrandOfferType = {
  id: string;
  voucher: string;
  amountMonthly: number;
  currentDiscount: number;
  nextDiscount: number;
  finalDiscount?: number;
  order: number;
  savings: number;
};

const NON_CARDED_BRAND_OFFERS: RewardBrandOfferType[] = [
  {
    id: 'Amazon_QC_1_2000',
    voucher: 'Amazon',
    amountMonthly: 5000,
    amountAnnually: 60000,
    currentDiscount: 2,
    with5K: null,
    with10K: 5,
    extraSavings: 1800,
    order: 10,
    savings: 12000,
  },
  {
    id: 'Flipkart_QC_1_1000',
    voucher: 'Flipkart',
    amountMonthly: 5000,
    amountAnnually: 60000,
    currentDiscount: 2,
    with5K: null,
    with10K: 5,
    extraSavings: 1800,
    order: 20,
    savings: 12000,
  },
  {
    id: 'Amazon_Fresh_QC_1_2000',
    voucher: 'Amazon Fresh',
    amountMonthly: 5000,
    amountAnnually: 60000,
    currentDiscount: 2,
    with5K: null,
    with10K: 5,
    extraSavings: 1800,
    order: 30,
    savings: 12000,
  },
  {
    id: 'Myntra_1_2000',
    voucher: 'Myntra',
    amountMonthly: 3000,
    amountAnnually: 36000,
    currentDiscount: 3,
    with5K: null,
    with10K: 6,
    extraSavings: 1080,
    order: 40,
    savings: 12000,
  },
  {
    id: 'PVR_QC_1_2000',
    voucher: 'PVR',
    amountMonthly: 3000,
    amountAnnually: 36000,
    currentDiscount: 14,
    with5K: null,
    with10K: 20,
    extraSavings: 2160,
    order: 50,
    savings: 12000,
  },
  {
    id: 'Ajio_1_2000',
    voucher: 'Ajio',
    amountMonthly: 2000,
    amountAnnually: 24000,
    currentDiscount: 1.5,
    with5K: null,
    with10K: 4,
    extraSavings: 600,
    order: 80,
    savings: 12000,
  },
  {
    id: 'Mc_Donalds_1_1000',
    voucher: 'Mc Donalds',
    amountMonthly: 2000,
    amountAnnually: 24000,
    currentDiscount: 6,
    with5K: null,
    with10K: 12,
    extraSavings: 1440,
    order: 90,
    savings: 12000,
  },
  {
    id: 'Flights',
    voucher: 'Flights',
    amountMonthly: 5000,
    amountAnnually: 60000,
    currentDiscount: 2,
    with5K: null,
    with10K: 5,
    extraSavings: 1800,
    order: 100,
    savings: 12000,
  },
];

const CARDED_BRAND_OFFERS_2K: CardedBrandOfferType[] = [
  {
    id: 'Amazon_QC_1_2000',
    voucher: 'Amazon',
    amountMonthly: 5000,
    currentDiscount: 2.5,
    nextDiscount: 4,
    finalDiscount: 5,
    order: 10,
    savings: 8000,
  },
  {
    id: 'Flipkart_QC_1_1000',
    voucher: 'Flipkart',
    amountMonthly: 5000,
    currentDiscount: 3,
    nextDiscount: 4,
    finalDiscount: 5,
    order: 20,
    savings: 8000,
  },
  {
    id: 'Amazon_Fresh_QC_1_2000',
    voucher: 'Amazon Fresh',
    amountMonthly: 10000,
    currentDiscount: 3.5,
    nextDiscount: 4.3,
    finalDiscount: 5,
    order: 30,
    savings: 8000,
  },
  {
    id: 'Myntra_1_2000',
    voucher: 'Myntra',
    amountMonthly: 3000,
    currentDiscount: 4,
    nextDiscount: 5,
    finalDiscount: 6,
    order: 40,
    savings: 8000,
  },
  {
    id: 'PVR_QC_1_2000',
    voucher: 'PVR',
    amountMonthly: 3000,
    currentDiscount: 16,
    nextDiscount: 18,
    finalDiscount: 20,
    order: 50,
    savings: 8000,
  },
  {
    id: 'Ajio_1_2000',
    voucher: 'Ajio',
    amountMonthly: 2000,
    currentDiscount: 3,
    nextDiscount: 3.5,
    finalDiscount: 4,
    order: 70,
    savings: 8000,
  },
  {
    id: 'Mc_Donalds_1_2000',
    voucher: 'Mc Donalds',
    amountMonthly: 2500,
    currentDiscount: 8,
    nextDiscount: 10,
    finalDiscount: 12,
    order: 80,
    savings: 8000,
  },
];

const CARDED_BRAND_OFFERS_5K: CardedBrandOfferType[] = [
  {
    id: 'Amazon_QC_1_2000',
    voucher: 'Amazon',
    amountMonthly: 5000,
    currentDiscount: 4,
    nextDiscount: 5,
    order: 10,
    savings: 5000,
  },
  {
    id: 'Flipkart_QC_1_1000',
    voucher: 'Flipkart',
    amountMonthly: 5000,
    currentDiscount: 4,
    nextDiscount: 5,
    order: 20,
    savings: 5000,
  },
  {
    id: 'Amazon_Fresh_QC_1_2000',
    voucher: 'Amazon Fresh',
    amountMonthly: 10000,
    currentDiscount: 4.3,
    nextDiscount: 5,
    order: 30,
    savings: 5000,
  },
  {
    id: 'Myntra_1_2000',
    voucher: 'Myntra',
    amountMonthly: 5000,
    currentDiscount: 5,
    nextDiscount: 6,
    order: 40,
    savings: 5000,
  },
  {
    id: 'PVR_QC_1_2000',
    voucher: 'PVR',
    amountMonthly: 5000,
    currentDiscount: 18,
    nextDiscount: 20,
    order: 50,
    savings: 5000,
  },
  {
    id: 'Ajio_1_2000',
    voucher: 'Ajio',
    amountMonthly: 5000,
    currentDiscount: 3.5,
    nextDiscount: 4,
    order: 70,
    savings: 5000,
  },
  {
    id: 'Mc_Donalds_1_2000',
    voucher: 'Mc Donalds',
    amountMonthly: 5000,
    currentDiscount: 10,
    nextDiscount: 12,
    order: 80,
    savings: 5000,
  },
];

class RewardBrandOffersService {
  public async getBrandOffers(
    mobile: Mobile,
    simBindingSignature?: string,
    appVersion?: string,
  ): Promise<RewardBrandOffersResponseType | null> {
    const customer = await CustomerService.getCustomer({ mobile });
    const pricingTier = await this.getCustomerPricingTier(customer);

    return this.getBrandOffersByPricingTier(pricingTier, customer, simBindingSignature || '', appVersion);
  }

  public getBrandOffersForDiscoveryUser(): RewardBrandOffersResponseType {
    return this.buildResponse({
      title: `Save upto ###₹${NON_CARDED_BRAND_OFFERS[0].savings.toLocaleString(
        'en-IN',
      )}/ year### on your daily spends`,
      currentDiscountLabel: 'Without novio card',
      novioDiscountLabel: 'With novio card (FD 10K+)',
      ctaText: 'Get novio Card now',
      ctaAction: { screen: RegistrationScreenEnum.ONBOARDING_MOBILE_SCREEN },
      rows: NON_CARDED_BRAND_OFFERS,
      novioDiscountSelector: (row) => row.with10K,
    });
  }

  public async getBrandOffersByPricingTier(
    pricingTier: VoucherPricingTier,
    customer?: Customer,
    simBindingSignature?: string,
    appVersion?: string,
  ): Promise<RewardBrandOffersResponseType | null> {
    return this.getBrandOffersByTier(pricingTier, customer, simBindingSignature || '', appVersion);
  }

  private async getCustomerPricingTier(customer: Customer): Promise<VoucherPricingTier> {
    await CustomerService.loadCustomerDetails(customer);

    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });

    return VoucherPricingService.getCustomerPricingTier({
      customerSbmLeadDetails: customer.customerSbmLeadDetails,
      customerDcbLeadDetails: customer.customerDcbLeadDetails,
      customerYesBankLeadDetails: customer.customerYesBankLeadDetails,
      customerSbmSummary: customer.customerSbmSummary,
      customerDcbSummary: customer.customerDcbSummary,
      customerIobLeadDetails: iobCustomerDetail
        ? { isCardIssued: iobCustomerDetail.cardIssued, fdAmount: iobCustomerDetail.meta?.fdAmount }
        : null,
    });
  }

  private async getBrandOffersByTier(
    pricingTier: VoucherPricingTier,
    customer?: Customer,
    simBindingSignature?: string,
    appVersion?: string,
  ): Promise<RewardBrandOffersResponseType | null> {
    let ctaAction: RewardBrandOffersCtaActionType | null = null;
    if (customer) {
      ctaAction = await NonCardedCustomerCtaService.getApplyNowCtaAction(customer, 'DEFAULT', appVersion);
      if (!ctaAction) {
        return null;
      }
    }
    switch (pricingTier) {
      case VoucherPricingTierEnum.NON_CARDED:
        return this.buildResponse({
          title: `Save upto ###₹${NON_CARDED_BRAND_OFFERS[0].savings.toLocaleString(
            'en-IN',
          )}/ year### on your daily spends`,
          currentDiscountLabel: 'Without novio card',
          novioDiscountLabel: 'With novio card ###(FD 10K+)###',
          ctaText: 'Get novio Card now',
          ctaAction: ctaAction || {
            screen: RegistrationScreenEnum.ONBOARDING_MOBILE_SCREEN,
            canPop: true,
            target: OfferBannerTargetEnum.INAPP,
            nextScreen: CustomerScreenEnum.CUSTOMER_DASHBOARD,
            discoveryScreenSelectedLender: DiscoveryScreenSelectedLenderEnum.AUTO,
            nextScreenTarget: OfferBannerTargetEnum.INAPP,
          },
          rows: NON_CARDED_BRAND_OFFERS,
          novioDiscountSelector: (row) => row.with10K,
        });
      case VoucherPricingTierEnum.TIER_2K:
        return this.buildCardedResponse({
          rows: CARDED_BRAND_OFFERS_2K,
          currentTierLabel: 'FD - 2K',
          nextTierLabel: 'FD - 5K',
          finalTierLabel: 'FD - 10K',
          ctaAction: await this.getUpgradeLimitCtaAction(customer, simBindingSignature, 'REWARD_BRAND_OFFERS'),
        });
      case VoucherPricingTierEnum.TIER_5K:
        return this.buildCardedResponse({
          rows: CARDED_BRAND_OFFERS_5K,
          currentTierLabel: 'FD - 5K',
          nextTierLabel: 'FD - 10K',
          ctaAction: await this.getUpgradeLimitCtaAction(customer, simBindingSignature, 'REWARD_BRAND_OFFERS'),
        });
      case VoucherPricingTierEnum.TIER_10K:
      default:
        return null;
    }
  }

  public async getUpgradeLimitCtaAction(
    customer?: Customer,
    simBindingSignature?: string,
    source: UpgradeLimitCtaSourceType = 'VOUCHER',
  ): Promise<RewardBrandOffersCtaActionType> {
    const buttonName = source === 'NOVIO_SCORE' ? 'Upgrade FD' : 'Upgrade Limit';
    const eventPayload = {
      eventName: source === 'NOVIO_SCORE' ? 'banner_clicked' : 'button_clicked',
      analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'],
      eventProperties: { buttonName },
    };
    const nextScreen =
      source === 'REWARD_BRAND_OFFERS'
        ? CustomerScreenEnum.REWARDS_DETAILS_SCREEN
        : source === 'NOVIO_SCORE'
        ? CustomerScreenEnum.CREDIT_SCORE_DETAIL_SCREEN
        : CustomerScreenEnum.REWARDS_VOUCHER_PRE_PAYMENT_DETAIL_SCREEN;
    const nextScreenTarget = OfferBannerTargetEnum.INAPP;

    if (
      customer?.customerSbmLeadDetails?.cardIssued &&
      customer?.customerSbmSummary &&
      !customer.customerSbmSummary.cardClosed
    ) {
      const screenAndAction = await CustomerSpenseService.getScreenAndActionForSbmBanner({
        sbmLeadDetails: customer.customerSbmLeadDetails,
        simBindingSignature: simBindingSignature || '',
        disableMpinScreenForVoucher: true,
      });

      if (screenAndAction.simBindingRequired) {
        return {
          target: OfferBannerTargetEnum.INAPP,
          screen: (screenAndAction.targetScreen ?? SbmScreenResolver.getLandingScreen(customer)) as CustomerScreenEnum,
          mode: SpenseModuleEnum.DASHBOARD,
          event: eventPayload,
          nextScreen,
          nextScreenTarget,
        };
      }

      return {
        target: OfferBannerTargetEnum.INAPP,
        screen: (screenAndAction.targetScreen ?? SbmScreenResolver.getLandingScreen(customer)) as CustomerScreenEnum,
        mode: SpenseModuleEnum.UPGRADE_LIMIT,
        event: eventPayload,
      };
    }

    if (
      customer?.customerDcbLeadDetails?.cardIssued &&
      customer?.customerDcbSummary &&
      !customer.customerDcbSummary.cardClosed
    ) {
      const screenAndAction = await DcbSpenseService.getScreenAndActionForDcbBanner({
        dcbLeadDetails: customer.customerDcbLeadDetails,
        simBindingSignature: simBindingSignature || '',
        disableMpinScreenForVoucher: true,
      });

      if (screenAndAction.simBindingRequired) {
        return {
          target: OfferBannerTargetEnum.INAPP,
          screen: screenAndAction.targetScreen as CustomerScreenEnum,
          mode: SpenseModuleEnum.DASHBOARD,
          event: eventPayload,
          nextScreen,
          nextScreenTarget,
        };
      }

      return {
        target: OfferBannerTargetEnum.INAPP,
        screen: (screenAndAction.targetScreen ?? CustomerScreenEnum.DCB_SDK_LANDING_MODULE) as CustomerScreenEnum,
        mode: SpenseModuleEnum.UPGRADE_LIMIT,
        event: eventPayload,
      };
    }

    return {
      target: OfferBannerTargetEnum.INAPP,
      screen: CustomerScreenEnum.CARD_MANAGEMENT_SCREEN,
      mode: SpenseModuleEnum.UPGRADE_LIMIT,
      event: eventPayload,
    };
  }

  private buildCardedResponse(params: {
    rows: CardedBrandOfferType[];
    currentTierLabel: string;
    nextTierLabel: string;
    finalTierLabel?: string;
    ctaAction: RewardBrandOffersCtaActionType;
  }): RewardBrandOffersResponseType {
    const { rows: offerRows, currentTierLabel, nextTierLabel, finalTierLabel, ctaAction } = params;

    const yearlyMaxSavings = offerRows[0]?.savings ?? 0;

    const rows = [...offerRows]
      .sort((a, b) => a.order - b.order)
      .map((offer) => ({
        data: {
          brand: `${offer.voucher} ₹${offer.amountMonthly.toLocaleString('en-IN')}`,
          current_discount: this.formatAmount(Math.round(offer.amountMonthly * (1 - offer.currentDiscount / 100))),
          novio_discount: this.formatAmount(Math.round(offer.amountMonthly * (1 - offer.nextDiscount / 100))),
          extra_savings:
            offer.finalDiscount !== undefined
              ? this.formatAmount(Math.round(offer.amountMonthly * (1 - offer.finalDiscount / 100)))
              : '',
        },
      }));

    const columns: RewardBrandOffersColumnType[] = [
      { key: 'brand', label: 'Brand voucher' },
      { key: 'current_discount', label: currentTierLabel },
      { key: 'novio_discount', label: nextTierLabel },
    ];

    if (finalTierLabel) {
      columns.push({ key: 'extra_savings', label: finalTierLabel });
    }

    return {
      title: `Save upto ###₹${yearlyMaxSavings.toLocaleString('en-IN')}/ year### on your daily spends`,
      columns,
      rows,
      ctaText: 'Upgrade Limit',
      ctaAction,
    };
  }

  private buildResponse(params: {
    title: string;
    currentDiscountLabel: string;
    novioDiscountLabel: string;
    ctaText: string;
    ctaAction: RewardBrandOffersCtaActionType;
    rows: RewardBrandOfferType[];
    novioDiscountSelector: (row: RewardBrandOfferType) => number | null;
  }): RewardBrandOffersResponseType {
    const rows = [...params.rows]
      .sort((left, right) => left.order - right.order)
      .map((row) => ({
        data: {
          brand: `${row.voucher} ₹${row.amountMonthly.toLocaleString('en-IN')}`,
          current_discount: this.formatPercentage(row.currentDiscount),
          novio_discount: this.formatPercentage(params.novioDiscountSelector(row) ?? 0),
          extra_savings: this.formatAmount(row.extraSavings),
        },
      }));

    return {
      title: params.title,
      columns: [
        {
          key: 'brand',
          label: 'Brand voucher \n###(x 12 months)###',
        },
        {
          key: 'current_discount',
          label: params.currentDiscountLabel,
        },
        {
          key: 'novio_discount',
          label: params.novioDiscountLabel,
        },
        {
          key: 'extra_savings',
          label: 'Extra Savings###(Yr)###',
        },
      ],
      rows,
      ctaText: params.ctaText,
      ctaAction: params.ctaAction,
    };
  }

  private formatPercentage(value: number): string {
    return `${value}%`;
  }

  private formatAmount(value: number): string {
    return `₹${value.toLocaleString('en-IN')}`;
  }
}

export default new RewardBrandOffersService();
