import Database, {
  ChainableContract,
  DatabaseQueryBuilderContract,
  SimplePaginatorContract,
  TransactionClientContract,
} from '@ioc:Adonis/Lucid/Database';
import { ModelAttributes, ModelQueryBuilderContract } from '@ioc:Adonis/Lucid/Orm';
import { DashboardSectionEnum } from 'App/Models/DashboardSection';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { TRAVEL_PROMO_COINS_SOURCE } from 'Contracts/constants/OnArrival';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import BookingTransaction, { BookingStatusEnum, BookingTransactionStatusEnum } from 'App/Models/BookingTransaction';
import CustomerReward from 'App/Models/CustomerReward';
import Mobile from 'App/Models/Mobile';
import OfferBanner from 'App/Models/OfferBanner';
import RewardsSummary from 'App/Models/RewardsSummary';
import VoucherMaster from 'App/Models/VoucherMaster';
import VoucherMasterV2 from 'App/Models/VoucherMasterV2';
import { TimelineStatusEnum } from 'Contracts/enums/CustomerRegistration';
import {
  RewardsSourceEnum,
  RewardsSummaryStatusEnum,
  RewardsSummaryTypeEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from 'Contracts/enums/Rewards';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { RewardsCategoryFilterEnum, RewardSortKeyEnum, RewardSortOrderEnum } from 'Contracts/enums/Rewards';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import {
  RewardsScreenEnum,
  RewardsRefundStatusResponseType,
  RewardRefundStatus,
  RewardsTransactionStatusResponseType,
  RewardsPurchaseResponseType,
  RewardsStatusEnum,
  RewardsTransactionHistoryStatusFilterEnum,
  VoucherPartnerEnum,
  VoucherCategoryEnum,
  // RewardsAssignmentStatusEnum, // only used by the commented-out block below now
} from 'Contracts/enums/Vouchers';
import { DateTime } from 'luxon';
import PaymentGateway, { PaymentInitiateResultType } from './PaymentGateway';
import CustomerService, { InvoiceDetails } from './CustomerService';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import Document from 'App/Models/Document';
import Utils from 'App/Utils/Utils';
import DocumentService from './DocumentService';
import Customer from 'App/Models/Customer';
import { FileTypeEnum } from 'Contracts/enums/Core';
import fs from 'fs';
// Coin-ledger crediting/debiting has migrated to novio-reward-service.
// import RewardsTransactionService from './RewardsTransactionService';
import RewardServiceBurnClient from './RewardServiceBurnClient';
import RewardServiceReadClient from './RewardServiceReadClient';
import { RewardServiceVoucherAssignmentTriggerPayloadType } from 'App/Kafka/Producers/RewardServiceVoucherAssignmentTriggerProducer';
import KafkaOutboxService from './KafkaOutboxService';
import KafkaOutboxEvent from 'App/Models/KafkaOutboxEvent';
import RewardServiceVoucherClient, {
  NotEligibleError,
  VoucherNotFoundError,
} from './RewardServiceVoucherClient';
import RewardsTransaction, { RewardsTransactionMetaType } from 'App/Models/RewardsTransaction';
// import RewardsSubTransaction from 'App/Models/RewardsSubTransaction';
import RewardsTransactionBreakup from 'App/Models/RewardsTransactionBreakup';
import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import PromotionalCoin from 'App/Models/PromotionalCoin';
import { SuccessType } from 'Contracts/types/Core';
import { SimplePaginator } from '@adonisjs/lucid/build/src/Database/Paginator/SimplePaginator';
import { OrderConfirmationResponseDataType } from 'App/Libraries/Airpay/OrderConfirmation';
import { AirpayTransactionCallbackApiResponseType } from 'Contracts/types/Airpay';
import { PayUWebhookPayloadType } from 'Contracts/types/PayU';
import { VerifyPaymentResponseDataType } from 'App/Libraries/Payu/VerifyPayment/index';
import PaymentStatusQueue from 'App/Queues/PaymentStatusQueue';
import RewardRedemptionBlockList from 'App/Models/RewardRedemptionBlockList';
// RewardsAssignmentQueueLog (customer-api's local model)/RewardsAssignmentQueue
// are gone — the assignment worker, and its own durable queue-log row, have
// migrated to novio-reward-service (see voucher_assignment_service.ts there).
// The trigger event itself is now sent via a transactional outbox
// (enqueueVoucherAssignmentOutbox/KafkaOutboxService) instead of a bare
// producer.send() call, to close the dual-write gap that existed here.
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from './MonitoringService';
import BookingTransactionService from './BookingTransactionService';
import { PaymentRefundStatusEnum } from 'App/Models/PaymentRefundRequestLog';
import VoucherPricingService, { VoucherPricingTier, VoucherPricingTierEnum } from './VoucherPricingService';
import ComponentDataService from './ComponentDataService';
import { ComponentDataIdEnum } from 'Contracts/enums/ScreenView';
import RewardBrandOffersService, { RewardBrandOffersResponseType } from './RewardBrandOffersService';
import { PaymentGatewayEnum } from '../../contracts/enums/OnArrival';

type SortType = {
  key: RewardSortKeyEnum;
  order: RewardSortOrderEnum;
};

type VoucherAsset = {
  id: string;
  logo: string | null;
  voucherBanner: string | null;
  voucherCardBanner: string | null;
};

export type RewardsTierUpgradeBannerType = {
  asset?: string;
  description?: string;
  highlightedWords?: {
    text: string;
    color: string;
  }[];
  brandOffers?: RewardBrandOffersResponseType | null;
};

export type VoucherMasterResponseType = {
  id: string;
  header: string;
  subHeader: string;
  brandName: string;
  denomination: number;
  partner: VoucherPartnerEnum;
  title: string;
  coins: number;
  amount: number;
  savings: number;
  groupId: string;
  category: VoucherCategoryEnum;
  logo: string;
  voucherBanner: string;
  voucherCardBanner: string;
  order: number;
  offer?: number;
};

export type RewardsListReturnType = {
  // Always the plain pagination-meta object from .toJSON() (or reward-
  // service's equivalent), never a live ModelPaginatorContract instance.
  meta: Record<string, unknown>;
  data: VoucherMasterResponseType[];
  banners: OfferBanner[];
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

export type CustomerRewardBalanceType = {
  promoCoins: number;
  coins: number;
  travelPromoCoins: number;
};

export type PromoCoinsNotificationStatusResponseType = {
  promoCoins: number;
  canShow: boolean;
};

export type RewardsTransactionResponseType = {
  id: number;
  customerId: number;
  airpayTransactionId: number;
  transactionId: number;
  voucherId: string;
  amount: number | null;
  coins: number;
  type: RewardsTransactionTypeEnum;
  purpose: RewardsTransactionPurposeEnum;
  source: string;
  displayMessage?: string;
  status: RewardsTransactionStatusEnum;
  meta: RewardsTransactionMetaType;
  createdAt: DateTime;
  endDate?: DateTime | null;
  startDate?: DateTime | null;
  canViewVoucherDetails: boolean;
  canViewBookingDetails: boolean;
  orderId: string;
  airpayId: number;
  paymentId: string | null;
  title: string | null;
  logo: string | null;
  bookingTransactionId?: number;
  bookingReference?: string;
  onArrivalOrderId?: string;
  isSubTransaction?: boolean; // Flag to identify sub-transactions (partial refunds)
  parentTransactionId?: number; // Parent rewards transaction ID for sub-transactions
  refundPercentage?: number; // For partial refunds
  refundAmount?: number; // For partial refunds
};

export type RewardsRequestType = {
  mobile: Mobile;
  sort?: SortType[];
  categories?: RewardsCategoryFilterEnum[];
  page: number;
  limit: number;
  coinsInfo?: CustomerRewardBalanceType;
};

class RewardsService {
  private static readonly VOUCHER_SAVINGS_DOUBLE_PRECISION_VERSION = '1.9.1';

  public formatVouchersForAppVersion(
    vouchers: VoucherMasterResponseType[],
    appVersion?: string,
  ): VoucherMasterResponseType[] {
    const shouldTypecastToInteger = !Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      RewardsService.VOUCHER_SAVINGS_DOUBLE_PRECISION_VERSION,
    );

    if (!shouldTypecastToInteger) {
      return vouchers;
    }

    return vouchers.map((voucher) => ({
      ...voucher,
      savings: typeof voucher.savings === 'number' ? Math.floor(voucher.savings) : voucher.savings,
    }));
  }

  private async getRewardsListingBanners(appVersion?: string): Promise<OfferBanner[]> {
    const isBannerEligibleByAppVersion = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.REWARDS_LISTING_BANNER_ROLLOUT_APP_VERSION,
    );

    if (!isBannerEligibleByAppVersion) {
      return [];
    }

    const today = DateTime.local().toString();

    return OfferBanner.query()
      .where({ screen: CustomerScreenEnum.REWARDS_LISTING, section: DashboardSectionEnum.REWARDS, is_active: true })
      .andWhere('startDate', '<=', today)
      .andWhere('endDate', '>=', today);
  }

  public async getRewardsTierUpgradeBanner(
    pricingTier: VoucherPricingTier,
    appVersion?: string,
    customer?: Customer,
    simBindingSignature?: string,
  ): Promise<RewardsTierUpgradeBannerType | null> {
    const isBannerEligibleByAppVersion = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.VOUCHER_MASTER_V2_APP_VERSION,
    );

    if (!isBannerEligibleByAppVersion) {
      return null;
    }
    if (pricingTier === VoucherPricingTierEnum.TIER_10K) {
      return null;
    }

    if (customer?.showIob) {
      return null;
    }

    if (VoucherPricingService.shouldHideFdUnder10kUpgrade(pricingTier, customer?.meta?.userCategory)) {
      return null;
    }

    const componentIdByTier: Record<
      Exclude<VoucherPricingTierEnum, VoucherPricingTierEnum.TIER_10K>,
      ComponentDataIdEnum
    > = {
      [VoucherPricingTierEnum.NON_CARDED]: ComponentDataIdEnum.REWARDS_FD_UPGRADE_BANNER_NON_CARDED,
      [VoucherPricingTierEnum.TIER_2K]: ComponentDataIdEnum.REWARDS_FD_UPGRADE_BANNER_2K,
      [VoucherPricingTierEnum.TIER_5K]: ComponentDataIdEnum.REWARDS_FD_UPGRADE_BANNER_5K,
    };

    const componentId =
      componentIdByTier[pricingTier as Exclude<VoucherPricingTierEnum, VoucherPricingTierEnum.TIER_10K>];
    const [component] = await ComponentDataService.getComponentsDataByIds([componentId]);

    if (!component) {
      return null;
    }
    const bannerBrandOffers = await RewardBrandOffersService.getBrandOffersByPricingTier(
      pricingTier,
      customer,
      simBindingSignature || '',
      appVersion,
    );
    if (!bannerBrandOffers) {
      return null;
    }

    return {
      asset: component.values.asset,
      description: component.values.description,
      highlightedWords: component.values.highlightedWords,
      brandOffers: bannerBrandOffers,
    };
  }

  private getVoucherMasterV2ResolvedExpressions(
    pricingTier: VoucherPricingTier,
    customerBalance: number,
  ): {
    amountExpression: string;
    savingsExpression: string;
    coinsExpression: string;
    tierActiveExpression: string;
  } {
    const nonCardedAmount = VoucherMasterV2.queryColumn('amountNonCarded');
    const nonCardedSavings = VoucherMasterV2.queryColumn('savingNonCarded');
    const nonCardedActive = VoucherMasterV2.queryColumn('isActiveNonCarded');

    if (pricingTier === VoucherPricingTierEnum.NON_CARDED) {
      return {
        amountExpression: nonCardedAmount,
        savingsExpression: nonCardedSavings,
        coinsExpression: '0',
        tierActiveExpression: `${nonCardedActive} = true`,
      };
    }

    const amountColumn = VoucherMasterV2.queryColumn(`amount${pricingTier}`);
    const savingsColumn = VoucherMasterV2.queryColumn(`saving${pricingTier}`);
    const coinsColumn = VoucherMasterV2.queryColumn(`coins${pricingTier}`);
    const tierActiveColumn = VoucherMasterV2.queryColumn(`isActive${pricingTier}`);
    const tierCoinsAvailableExpression = `COALESCE(${coinsColumn}, 0) <= ${customerBalance}`;
    const requestedTierApplicableExpression = `${tierActiveColumn} = true AND ${tierCoinsAvailableExpression}`;

    return {
      amountExpression: `CASE WHEN ${requestedTierApplicableExpression} THEN ${amountColumn} ELSE ${nonCardedAmount} END`,
      savingsExpression: `CASE WHEN ${requestedTierApplicableExpression} THEN ${savingsColumn} ELSE ${nonCardedSavings} END`,
      coinsExpression: `CASE WHEN ${requestedTierApplicableExpression} THEN COALESCE(${coinsColumn}, 0) ELSE 0 END`,
      tierActiveExpression: `(${requestedTierApplicableExpression}) OR ${nonCardedActive} = true`,
    };
  }

  private async getVoucherAssetMap(voucherIds: string[]): Promise<Map<string, VoucherAsset>> {
    const voucherAssetMap = new Map<string, VoucherAsset>();

    if (!voucherIds.length) {
      return voucherAssetMap;
    }

    const v1Vouchers = await VoucherMaster.query()
      .select(
        `${VoucherMaster.queryColumn('id')} as id`,
        `${VoucherMaster.queryColumn('logo')} as logo`,
        `${VoucherMaster.queryColumn('voucherBanner')} as voucherBanner`,
        `${VoucherMaster.queryColumn('voucherCardBanner')} as voucherCardBanner`,
      )
      .pojo<VoucherAsset>()
      .whereIn(VoucherMaster.queryColumn('id'), voucherIds);

    v1Vouchers.forEach((voucher) => {
      voucherAssetMap.set(voucher.id, voucher);
    });

    const missingVoucherIds = voucherIds.filter((voucherId) => !voucherAssetMap.has(voucherId));

    if (!missingVoucherIds.length) {
      return voucherAssetMap;
    }

    const v2Vouchers = await VoucherMasterV2.query()
      .select(
        `${VoucherMasterV2.queryColumn('id')} as id`,
        `${VoucherMasterV2.queryColumn('logo')} as logo`,
        `${VoucherMasterV2.queryColumn('voucherBanner')} as voucherBanner`,
        `${VoucherMasterV2.queryColumn('voucherCardBanner')} as voucherCardBanner`,
      )
      .pojo<VoucherAsset>()
      .whereIn(VoucherMasterV2.queryColumn('id'), missingVoucherIds);

    v2Vouchers.forEach((voucher) => {
      voucherAssetMap.set(voucher.id, voucher);
    });

    return voucherAssetMap;
  }

  public getAll(data: {
    sorts?: SortType[];
    categories?: RewardsCategoryFilterEnum[];
    customerBalance: number;
  }): DatabaseQueryBuilderContract<VoucherMasterResponseType> {
    const { sorts, categories, customerBalance } = data;
    let orderFilter = [
      {
        column: `order`,
        order: RewardSortOrderEnum.ASC,
      },
    ];

    if (sorts?.length) {
      orderFilter = sorts.map((sort) => {
        return { column: sort.key, order: sort.order };
      });
    }

    const categoryFilter = categories?.filter(
      (category) =>
        ![RewardsCategoryFilterEnum.ALL, RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS].includes(category),
    );

    const modelQuery = VoucherMaster.query()
      .with('vouchers', (builder: ChainableContract) => {
        builder
          .select(
            '*',
            Database.raw(`
          CASE
            WHEN coins > ${customerBalance} THEN 0
            ELSE 1
          END AS coin_status
        `),
            Database.raw(`
            ROW_NUMBER() OVER (
            PARTITION BY group_id
            ORDER BY CASE WHEN coins > ${customerBalance} THEN 0 ELSE 1 END DESC, coins DESC
          ) AS rn
        `),
            Database.raw(`(COUNT(*) OVER (PARTITION BY group_id)-1) as offer`),
          )
          .where('is_active', true)
          .if(categoryFilter?.length, (ifQuery) => {
            ifQuery.andWhereIn('category', categoryFilter as RewardsCategoryFilterEnum[]);
          })
          .if(
            categories?.length && categories.includes(RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS),
            (ifQuery) => {
              ifQuery.andWhere('coins', '<=', customerBalance);
            },
          );
      })
      .from('vouchers')
      .pojo<VoucherMasterResponseType>()
      .select(
        VoucherMaster.columnName('id'),
        VoucherMaster.columnName('groupId'),
        VoucherMaster.columnName('amount'),
        VoucherMaster.columnName('denomination'),
        VoucherMaster.columnName('coins'),
        VoucherMaster.columnName('savings'),
        VoucherMaster.columnName('category'),
        VoucherMaster.columnName('logo'),
        VoucherMaster.columnName('voucherBanner'),
        VoucherMaster.columnName('voucherCardBanner'),
        VoucherMaster.columnName('title'),
        VoucherMaster.columnName('partner'),
        VoucherMaster.columnName('header'),
        VoucherMaster.columnName('subHeader'),
        VoucherMaster.columnName('order'),
        'offer',
      )
      .where('rn', 1)
      .orderBy('coin_status', 'desc');

    orderFilter.forEach(({ column, order }) => {
      modelQuery.orderBy(column, order);
    });

    return modelQuery as DatabaseQueryBuilderContract<VoucherMasterResponseType>;
  }

  public getAllV2(data: {
    sorts?: SortType[];
    categories?: RewardsCategoryFilterEnum[];
    customerBalance: number;
    pricingTier: VoucherPricingTier;
  }): DatabaseQueryBuilderContract<VoucherMasterResponseType> {
    const { sorts, categories, customerBalance, pricingTier } = data;
    let effectivePricingTier =
      customerBalance === 0 && pricingTier !== VoucherPricingTierEnum.NON_CARDED
        ? VoucherPricingTierEnum.NON_CARDED
        : pricingTier;

    const isNonCardedUser = effectivePricingTier === VoucherPricingTierEnum.NON_CARDED;

    // update non carded to 10k tier for listing as non-carded vouchers will be shown to all users but pricing will be decided based on eligibility
    if (isNonCardedUser) {
      effectivePricingTier = VoucherPricingTierEnum.TIER_10K;
    }

    let orderFilter = [
      {
        column: 'order',
        order: RewardSortOrderEnum.ASC,
      },
    ];

    if (sorts?.length) {
      orderFilter = sorts.map((sort) => ({ column: sort.key, order: sort.order }));
    }

    const categoryFilter = categories?.filter(
      (category) =>
        ![RewardsCategoryFilterEnum.ALL, RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS].includes(category),
    );

    const { amountExpression, savingsExpression, coinsExpression, tierActiveExpression } =
      this.getVoucherMasterV2ResolvedExpressions(effectivePricingTier, customerBalance);
    const coinStatusExpression = `CASE WHEN ${coinsExpression} > ${customerBalance} THEN 0 ELSE 1 END`;
    const nonCardedActiveColumn = VoucherMasterV2.queryColumn('isActiveNonCarded');

    const modelQuery = VoucherMasterV2.query()
      .with('vouchers', (builder: ChainableContract) => {
        builder
          .select(
            '*',
            Database.raw(`${amountExpression} as amount`),
            Database.raw(`${savingsExpression} as savings`),
            Database.raw(`${coinsExpression} as coins`),
            Database.raw(`${coinStatusExpression} AS coin_status`),
            Database.raw(`
            ROW_NUMBER() OVER (
              PARTITION BY group_id
              ORDER BY ${coinStatusExpression} DESC, ${coinsExpression} DESC
            ) AS rn
          `),
            Database.raw(`(COUNT(*) OVER (PARTITION BY group_id)-1) as offer`),
          )
          .where('is_active', true)
          .whereRaw(`(${tierActiveExpression})`)
          .whereRaw(`(${coinsExpression} <= ? OR ${nonCardedActiveColumn} = true)`, [customerBalance])
          .if(isNonCardedUser, (ifQuery) => {
            ifQuery.andWhereRaw(`${nonCardedActiveColumn} = true`);
          })
          .if(categoryFilter?.length, (ifQuery) => {
            ifQuery.andWhereIn('category', categoryFilter as RewardsCategoryFilterEnum[]);
          })
          .if(
            categories?.length && categories.includes(RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS),
            (ifQuery) => {
              ifQuery.whereRaw(`${coinsExpression} <= ?`, [customerBalance]);
            },
          );
      })
      .from('vouchers')
      .pojo<VoucherMasterResponseType>()
      .select(
        'id',
        'group_id as groupId',
        'brand_name as brandName',
        'denomination',
        'amount',
        'coins',
        'savings',
        'category',
        'logo',
        'voucher_banner as voucherBanner',
        'voucher_card_banner as voucherCardBanner',
        'title',
        'partner',
        'header',
        'sub_header as subHeader',
        'order',
        'offer',
      )
      .where('rn', 1)
      .orderBy('coin_status', 'desc');

    orderFilter.forEach(({ column, order }) => {
      modelQuery.orderBy(column, order);
    });

    return modelQuery as DatabaseQueryBuilderContract<VoucherMasterResponseType>;
  }

  // Migrated to novio-reward-service — catalog lookup, listing banners, and
  // coinSummary assembly all moved there (see RewardsListingService on that
  // side). Only customer-timeline tracking stays here (novio-api's own
  // local analytics record, not reward-service's concern).
  public async getAllRewards({
    mobile,
    sort: sorts,
    categories,
    page,
    limit,
    appVersion,
  }: RewardsRequestType & { appVersion?: string }): Promise<RewardsListReturnType> {
    const customer = await CustomerService.getCustomer({ mobile });

    const result = await RewardServiceVoucherClient.getRewardsListing({
      customerId: mobile.customerId,
      page,
      limit,
      appVersion,
      categories,
      sort: sorts,
    });

    await CustomerService.createCustomerTimeline({
      customerId: customer.id,
      status: TimelineStatusEnum.REWARD_FETCHED,
    });

    return result as RewardsListReturnType;
  }

  // Migrated to novio-reward-service — catalog lookup (V1/V2 dispatch +
  // pricing-tier resolution), listing banners, and coinSummary assembly all
  // moved there. Only customer-timeline tracking stays here.
  public async getAllRewardsV2({
    mobile,
    sort: sorts,
    categories,
    page,
    limit,
    appVersion,
  }: RewardsRequestType & { appVersion?: string }): Promise<RewardsListReturnType> {
    const customer = await CustomerService.getCustomer({ mobile });

    const result = await RewardServiceVoucherClient.getRewardsListing({
      customerId: mobile.customerId,
      page,
      limit,
      appVersion,
      categories,
      sort: sorts,
    });

    await CustomerService.createCustomerTimeline({
      customerId: customer.id,
      status: TimelineStatusEnum.REWARD_FETCHED,
    });

    return result as RewardsListReturnType;
  }

  // Superseded by the delegate above. Left commented out, not deleted, per
  // this migration's standing convention.
  /**
   * Get all rewards for discovery (guest) users with static promo coins
   */
  public async getAllRewardsForDiscoveryUser({
    sort: sorts,
    categories,
    page,
    limit,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    discoveryToken: _discoveryToken,
    appVersion,
  }: {
    sort?: SortType[];
    categories?: RewardsCategoryFilterEnum[];
    page: number;
    limit: number;
    discoveryToken: string;
    appVersion?: string;
  }): Promise<RewardsListReturnType> {
    // Use static promo coins for discovery users
    const customerBalance = Utils.DISCOVERY_USER_STATIC_PROMO_COINS;

    const [voucherResult, banners] = await Promise.all([
      this.getAll({ customerBalance, sorts, categories }).paginate(page, limit),
      this.getRewardsListingBanners(appVersion),
    ]);

    const { meta, data } = voucherResult.toJSON();

    const formattedVouchers = this.formatVouchersForAppVersion(data, appVersion);

    // No customer timeline for discovery users

    return {
      meta: {
        ...meta,
        categories,
        sorts,
      },
      data: formattedVouchers,
      banners,
      coinSummary: {
        icon: 'https://cdn.novio.in/static/images/novio-coins-20012026.png',
        totalCoins: customerBalance,
        earnedCoins: 0,
        earnedCoinTitle: 'Earned Coins',
        promotionalCoins: customerBalance,
        totalBalanceTitle: 'Current Balance',
        promotionalCoinTitle: 'Promo Coins',
      },
    };
  }

  public async getAllRewardsForDiscoveryUserV2({
    sort: sorts,
    categories,
    page,
    limit,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    discoveryToken: _discoveryToken,
    appVersion,
  }: {
    sort?: SortType[];
    categories?: RewardsCategoryFilterEnum[];
    page: number;
    limit: number;
    discoveryToken: string;
    appVersion?: string;
  }): Promise<RewardsListReturnType> {
    const customerBalance = Utils.DISCOVERY_USER_STATIC_PROMO_COINS;
    const pricingTier = VoucherPricingTierEnum.NON_CARDED;
    const [voucherResult, banners] = await Promise.all([
      this.getAllV2({
        customerBalance,
        sorts,
        categories,
        pricingTier,
      }).paginate(page, limit),
      this.getRewardsListingBanners(appVersion),
    ]);
    const { meta, data } = voucherResult.toJSON();
    const formattedVouchers = this.formatVouchersForAppVersion(data, appVersion);

    return {
      meta: {
        ...meta,
        categories,
        sorts,
      },
      data: formattedVouchers,
      banners,
      coinSummary: {
        icon: 'https://cdn.novio.in/static/images/novio-coins-20012026.png',
        totalCoins: customerBalance,
        earnedCoins: 0,
        earnedCoinTitle: 'Earned Coins',
        promotionalCoins: customerBalance,
        totalBalanceTitle: 'Current Balance',
        promotionalCoinTitle: 'Promo Coins',
      },
    };
  }

  public async getAllRewardsForCustomerScreen(customer: Customer): Promise<VoucherMasterResponseType[]> {
    const { coins, promoCoins } = await this.getCustomerRewardsBalance(customer.id, true);
    const customerBalance = coins + promoCoins;
    return this.getAll({ customerBalance });
  }

  public async checkRewardRedemptionBlockList(customerId: number): Promise<void> {
    const rewardsBlock = await RewardRedemptionBlockList.count({ customerId });
    if (rewardsBlock) {
      throw new UnProcessableException(
        'Your reward redemption is temporarily unavailable. Please contact novio support for assistance.',
      );
    }
  }

  public async purchaseRewardsVoucher(
    authUser: Mobile,
    { voucherId, appVersion }: { voucherId: string; appVersion?: string },
  ): Promise<RewardsPurchaseResponseType> {
    // Thin delegate: reward-service now owns the whole orchestration (voucher
    // lookup, pricing-tier/eligibility decision, the coin hold, and the
    // bridge call back into initiateRewardServicePayment() below for the one
    // remaining novio-api-owned step, Payment). This is the exact same
    // sequence this method used to run locally — see purchaseRewardsVoucherOld
    // just below, kept commented out, not deleted. Only the customer-timeline
    // write stays here (a novio-api-side effect, not reward-domain); the
    // CleverTap/MixPanel payment-initiated events now fire exactly once, from
    // initiateRewardServicePayment()'s bridge call, instead of here too.
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    let result;
    try {
      result = await RewardServiceVoucherClient.initiatePurchase({ customerId: customer.id, voucherId, appVersion });
    } catch (error) {
      if (error instanceof VoucherNotFoundError || error instanceof NotEligibleError) {
        throw new UnProcessableException(error.message);
      }
      throw error;
    }

    await CustomerService.createCustomerTimeline({
      customerId: customer.id,
      status: TimelineStatusEnum.REWARD_TRANSACTION_INITIATED,
      voucherId,
    });

    return result as unknown as RewardsPurchaseResponseType;
  }

  // New: called only by novio-reward-service when IT owns voucher-purchase
  // orchestration (reward-service resolves the voucher + creates the coin
  // hold locally, then calls here just for the Payment-domain half — same
  // bridge-call shape as initiateRewardServicePaymentRefund above). Payment
  // stays owned here: this does exactly what purchaseRewardsVoucher's own
  // PaymentGateway.initiateTransaction step already does, just triggered
  // from the other direction. Also fires the same CleverTap/MixPanel
  // payment-initiated analytics purchaseRewardsVoucher used to — moved here,
  // not duplicated, since that method stops being called at all for this
  // flow once Kong routes it straight to reward-service.
  //
  // Known gap, accepted deliberately for now: PaymentGateway.initiateTransaction
  // generates its own orderId internally (from the Airpay/PayU response), so
  // it can't be known by reward-service's burn-hold at creation time the way
  // purchaseRewardsVoucher's local orchestration could arrange it. Reward-service
  // creates its hold with orderId unset, then backfills it locally once this
  // call returns — see voucher_purchase_service.ts on that side.
  public async initiateRewardServicePayment(data: {
    customerId: number;
    voucher?: ModelAttributes<VoucherMaster>;
    // OnArrival/booking migration: reward-service now orchestrates the
    // booking (BookingTransaction lives in its own DB there), so this bridge
    // call only needs enough for PaymentGateway.initiateTransaction's
    // existing FLIGHT_BOOKING branch — same shape BookingsPaymentService's
    // local initiatePaymentTransaction() already passed before migrating.
    bookingTransaction?: { id: number; amount: number };
    rewardsTransactionId: number;
    appVersion?: string;
  }): Promise<PaymentInitiateResultType & { orderId: string; transactionId: number }> {
    const customer = await CustomerService.getCustomer({ customerId: data.customerId });

    const paymentInitiateResult = await PaymentGateway.initiateTransaction(
      data.bookingTransaction
        ? {
            customer,
            productType: AirpayTransactionProductTypeEnum.FLIGHT_BOOKING,
            bookingTransaction: data.bookingTransaction,
          }
        : {
            customer,
            productType: AirpayTransactionProductTypeEnum.REWARD,
            voucher: data.voucher as ModelAttributes<VoucherMaster>,
          },
      data.appVersion,
    );

    const orderId = PaymentGateway.getOrderId(paymentInitiateResult);
    const paymentTransaction = await PaymentTransaction.findOneBy({ orderId });
    if (!paymentTransaction) {
      throw new UnProcessableException('Payment transaction was not created');
    }

    await paymentTransaction.merge({ rewardServiceTransactionId: data.rewardsTransactionId }).save();

    // Analytics firing stays here deliberately (SDK credentials live in
    // novio-api, same reason wallet-details' analytics never moved either) —
    // but unlike wallet-details, novio-api's own purchaseRewardsVoucher()
    // never runs at all once Kong routes this flow's entry point directly to
    // reward-service, so this bridge call is now the only guaranteed
    // novio-api touchpoint per purchase. Moved here from there, not duplicated.
    // Voucher-specific only — OnArrival booking payments have no equivalent
    // novio_coins_payment_initiated analytics event in the original code.
    if (data.voucher) {
      const eventData = {
        brandName: data.voucher.brandName,
        voucherValue: data.voucher.denomination,
        discount: data.voucher.savings,
        amountPaid: data.voucher.amount,
        novioCoinsRedeemed: data.voucher.coins,
      };
      Event.emit('clevertap:novio_coins_payment_initiated', {
        ...eventData,
        customerId: data.customerId,
        step: CleverTapEventEnum.CT_NOVIO_COINS_PAYMENT_INITIATED,
      });
      Event.emit('mixpanel:novio_coins_payment_initiated', {
        ...eventData,
        customerId: data.customerId,
        step: MixPanelEventsEnum.MP_NOVIO_COINS_PAYMENT_INITIATED,
      });
    }

    return {
      ...paymentInitiateResult,
      orderId,
      transactionId: paymentTransaction.id,
    };
  }

  public async getCurrentMonthRedeemedDenominationAmount(customerId: number, brandName: string): Promise<number> {
    const totalRedeemed = await PaymentTransaction.query()
      .select(
        Database.raw(
          `SUM(COALESCE(( ${PaymentTransaction.queryColumn(
            'meta',
          )} -> 'voucher' ->> 'denomination')::numeric, 0)) as "totalAmount"`,
        ),
      )
      .whereRaw(`${PaymentTransaction.queryColumn('meta')} -> 'voucher' ->> 'brandName' = ?`, [brandName])
      .andWhere(PaymentTransaction.queryColumn('customerId'), customerId)
      .andWhere(PaymentTransaction.queryColumn('productType'), AirpayTransactionProductTypeEnum.REWARD)
      .andWhereIn(PaymentTransaction.queryColumn('transactionStatus'), [
        PaymentTransactionStatusEnum.SUCCESS,
        PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
        PaymentTransactionStatusEnum.PENDING,
      ])
      .andWhere(PaymentTransaction.queryColumn('createdAt'), '>=', DateTime.now().startOf('month').toSQL())
      .andWhere(PaymentTransaction.queryColumn('createdAt'), '<', DateTime.now().endOf('month').toSQL())
      .pojo<{ totalAmount: number }>()
      .first();

    return totalRedeemed?.totalAmount || 0;
  }

  // Narrow interface (not the full BookingTransaction Lucid model) so this
  // also accepts the plain object RewardServiceReadClient bridges back from
  // reward-service — these two helpers only ever read these two fields.
  private getBookingAssignmentStatus(bookingTransaction: {
    bookingStatus: BookingStatusEnum;
    transactionStatus: BookingTransactionStatusEnum;
  }): RewardsStatusEnum {
    if (bookingTransaction.bookingStatus === BookingStatusEnum.CONFIRMED) {
      return RewardsStatusEnum.ASSIGNED;
    }

    if (
      bookingTransaction.bookingStatus === BookingStatusEnum.CANCELLED &&
      bookingTransaction.transactionStatus === BookingTransactionStatusEnum.REFUND_INITIATED
    ) {
      return RewardsStatusEnum.REFUND_INITIATED;
    }

    if (
      bookingTransaction.bookingStatus === BookingStatusEnum.CANCELLED &&
      bookingTransaction.transactionStatus === BookingTransactionStatusEnum.REFUNDED
    ) {
      return RewardsStatusEnum.REFUND_SUCCESS;
    }

    if (bookingTransaction.bookingStatus === BookingStatusEnum.CANCELLED) {
      return RewardsStatusEnum.FAILED;
    }

    return RewardsStatusEnum.ASSIGNMENT_IN_PROGRESS;
  }

  private getBookingPaymentStatus(
    bookingTransaction: { bookingStatus: BookingStatusEnum; transactionStatus: BookingTransactionStatusEnum },
    airpayTransactionStatus: PaymentTransactionStatusEnum,
  ): PaymentTransactionStatusEnum {
    if (bookingTransaction.transactionStatus === BookingTransactionStatusEnum.REFUND_INITIATED) {
      return PaymentTransactionStatusEnum.REFUND_INITIATED;
    }

    if (bookingTransaction.transactionStatus === BookingTransactionStatusEnum.REFUNDED) {
      return PaymentTransactionStatusEnum.REFUND;
    }

    if (
      bookingTransaction.bookingStatus === BookingStatusEnum.CONFIRMED ||
      bookingTransaction.bookingStatus === BookingStatusEnum.PAYMENT_SUCCESS ||
      [BookingTransactionStatusEnum.SUCCESS, BookingTransactionStatusEnum.PAYMENT_SUCCESS].includes(
        bookingTransaction.transactionStatus,
      )
    ) {
      return PaymentTransactionStatusEnum.SUCCESS;
    }

    if (
      bookingTransaction.bookingStatus === BookingStatusEnum.CANCELLED ||
      [BookingTransactionStatusEnum.FAILED, BookingTransactionStatusEnum.CANCELLED].includes(
        bookingTransaction.transactionStatus,
      )
    ) {
      return PaymentTransactionStatusEnum.FAILED;
    }

    if (bookingTransaction.transactionStatus === BookingTransactionStatusEnum.IN_PROGRESS) {
      return PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS;
    }

    if (
      bookingTransaction.bookingStatus === BookingStatusEnum.PENDING ||
      bookingTransaction.transactionStatus === BookingTransactionStatusEnum.INITIATED
    ) {
      return PaymentTransactionStatusEnum.PENDING;
    }

    return airpayTransactionStatus;
  }

  public async getRewardsTransactionStatus(
    authUser: Mobile,
    { orderId }: { orderId: string },
  ): Promise<RewardsTransactionStatusResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const paymentTransaction = await PaymentTransaction.query().where({ orderId, customerId: customer.id }).first();

    if (!paymentTransaction) {
      throw new UnProcessableException('No transaction is in progress');
    }

    if (!paymentTransaction.meta?.redirectedDate) {
      const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
        redirectedDate: DateTime.now(),
      });

      await PaymentTransaction.updateOneBy(
        { id: paymentTransaction.id },
        {
          meta: paymentTransactionMeta,
        },
      );
    }

    await paymentTransaction.refresh();

    await PaymentGateway.checkPaymentStatus(paymentTransaction);

    await paymentTransaction.refresh();

    // ─── Flight booking handling ───────────────────────────────────────────────
    if (paymentTransaction.bookingTransactionId) {
      // BookingTransaction now lives in reward-service — bridge instead of
      // the local query that silently found nothing for any post-migration
      // booking (this is the exact screen the app lands on right after
      // paying, so this was a hard customer-facing failure, not a quiet gap).
      const bookingTransaction = await RewardServiceReadClient.getBookingTransactionById(
        paymentTransaction.bookingTransactionId,
      );

      if (!bookingTransaction || bookingTransaction.customerId !== customer.id) {
        throw new UnProcessableException('No booking found for this transaction');
      }

      // reward-service serializes these as plain strings (same enum values
      // ported from this model originally) — recast to the local enums so
      // the rest of this method reads exactly as it did pre-migration.
      const bookingStatus = bookingTransaction.bookingStatus as BookingStatusEnum;
      const transactionStatus = bookingTransaction.transactionStatus as BookingTransactionStatusEnum;

      const [statusIcon, statusScreen] = await Promise.all([
        BookingTransactionService.getStatusIconForTransaction(transactionStatus),
        BookingTransactionService.getStatusScreenForTransaction(transactionStatus),
      ]);

      const assignmentStatus = this.getBookingAssignmentStatus({ bookingStatus, transactionStatus });
      const paymentStatus = this.getBookingPaymentStatus(
        { bookingStatus, transactionStatus },
        paymentTransaction.transactionStatus,
      );
      let amount = paymentTransaction.amount;

      if (
        [PaymentTransactionStatusEnum.REFUND, PaymentTransactionStatusEnum.REFUND_INITIATED].includes(paymentStatus)
      ) {
        const refundStatus =
          paymentStatus === PaymentTransactionStatusEnum.REFUND_INITIATED
            ? RewardsTransactionStatusEnum.REFUND_INITIATED
            : RewardsTransactionStatusEnum.FULLY_REFUNDED;
        const refundTotals = this.getBookingRefundHistoryTotals(bookingTransaction.meta ?? undefined, refundStatus);
        amount = refundTotals?.amount ?? amount;
      }

      return {
        transactionId: paymentTransaction.id,
        voucherId: paymentTransaction.voucherId,
        productType: paymentTransaction.productType,
        title: 'novio flight booking',
        amount,
        logo: Utils.TRANSACTION_LOGO_FLIGHT_BOOKING,
        bookingTransactionId: bookingTransaction.id,
        bookingReference: bookingTransaction.bookingReference,
        bookingStatus,
        transactionStatus,
        statusIcon,
        statusScreen,
        paymentStatus,
        assignmentStatus,
        screen: RewardsScreenEnum.REWARD_STATUS_SCREEN,
        refundInitiationDate: paymentTransaction.meta?.refundInitiationDate,
        ...PaymentGateway.getPaymentGatewayTransactionId(paymentTransaction),
      };
    }

    // ─── Voucher handling (existing logic) ────────────────────────────────────
    // CustomerReward now lives in novio-reward-service — this used to be a
    // local read, only `.status` is used below.
    const rewardAssignmentStatus = await RewardServiceVoucherClient.getAssignmentStatus(
      customer.id,
      paymentTransaction.id,
    );

    const transactionFailedStatus = [
      PaymentTransactionStatusEnum.BOUNCED,
      PaymentTransactionStatusEnum.CANCEL,
      PaymentTransactionStatusEnum.DROPPED,
      PaymentTransactionStatusEnum.FAILED,
      PaymentTransactionStatusEnum.INCOMPLETE,
      PaymentTransactionStatusEnum.NO_RECORDS,
      PaymentTransactionStatusEnum.OTHER,
    ];

    if (!rewardAssignmentStatus.exists) {
      const pendingStatuses = [
        PaymentTransactionStatusEnum.PENDING,
        PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
      ];
      let transactionStatus: PaymentTransactionStatusEnum;
      if (paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.SUCCESS) {
        transactionStatus = PaymentTransactionStatusEnum.SUCCESS;
      } else if (paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.CANCELLED) {
        transactionStatus = PaymentTransactionStatusEnum.CANCELLED;
      } else if (pendingStatuses.includes(paymentTransaction.transactionStatus)) {
        transactionStatus = PaymentTransactionStatusEnum.PENDING;
      } else {
        transactionStatus = PaymentTransactionStatusEnum.FAILED;
      }

      return {
        transactionId: paymentTransaction.id,
        voucherId: paymentTransaction.voucherId,
        productType: paymentTransaction.productType,
        title: paymentTransaction.meta?.voucher?.title as string,
        bookingTransactionId: paymentTransaction?.bookingTransactionId ?? '',
        amount: paymentTransaction.amount,
        logo: paymentTransaction.meta?.voucher?.logo as string,
        paymentStatus: transactionStatus,
        assignmentStatus:
          transactionStatus === PaymentTransactionStatusEnum.SUCCESS ? RewardsStatusEnum.ASSIGNMENT_IN_PROGRESS : null,
        screen: RewardsScreenEnum.REWARD_STATUS_SCREEN,
        refundInitiationDate: paymentTransaction.meta?.refundInitiationDate,
        ...PaymentGateway.getPaymentGatewayTransactionId(paymentTransaction),
      };
    }

    const transactionStatus = transactionFailedStatus.includes(paymentTransaction.transactionStatus)
      ? PaymentTransactionStatusEnum.FAILED
      : paymentTransaction.transactionStatus;

    return {
      transactionId: paymentTransaction.id,
      voucherId: paymentTransaction.voucherId,
      productType: paymentTransaction.productType,
      title: paymentTransaction.meta?.voucher?.title as string,
      bookingTransactionId: paymentTransaction?.bookingTransactionId ?? '',
      amount: paymentTransaction.amount,
      logo: paymentTransaction.meta?.voucher?.logo as string,
      paymentStatus: paymentTransaction.transactionStatus,
      assignmentStatus: rewardAssignmentStatus.status as RewardsStatusEnum,
      screen:
        transactionStatus === PaymentTransactionStatusEnum.SUCCESS &&
        rewardAssignmentStatus.status === RewardsStatusEnum.ASSIGNED
          ? RewardsScreenEnum.REWARD_REDEMPTION_DETAILS_SCREEN
          : RewardsScreenEnum.REWARD_STATUS_SCREEN,
      refundInitiationDate: paymentTransaction.meta?.refundInitiationDate,
      ...PaymentGateway.getPaymentGatewayTransactionId(paymentTransaction),
    };
  }

  // CustomerReward migrated to novio-reward-service for every purchase made
  // since the cutover — the local table only still holds pre-migration
  // history. Tries local first (cheap, and the only source for legacy
  // rows), falls back to reward-service for anything created after.
  private async resolveCustomerRewardForInvoice(customerRewardId: number): Promise<{
    isRemote: boolean;
    customerId: number;
    amount: number;
    createdAt: DateTime;
    invoiceNumber: number | null;
    orderId: string | null | undefined;
    transactionId: number;
    voucherHeader: string | undefined;
    documentId: number | null;
  } | null> {
    const localReward = await CustomerReward.find(customerRewardId);
    if (localReward) {
      await localReward.load('paymentTransaction');
      return {
        isRemote: false,
        customerId: localReward.customerId,
        amount: localReward.amount,
        createdAt: localReward.createdAt,
        invoiceNumber: localReward.invoiceNumber,
        orderId: localReward.paymentTransaction?.orderId,
        transactionId: localReward.transactionId,
        voucherHeader: localReward.voucherDetails?.header,
        documentId: localReward.documentId,
      };
    }

    const remoteReward = await RewardServiceVoucherClient.getRewardForInvoice(customerRewardId);
    if (!remoteReward) {
      return null;
    }
    return {
      isRemote: true,
      customerId: remoteReward.customerId,
      amount: remoteReward.amount,
      createdAt: DateTime.fromISO(remoteReward.createdAt),
      invoiceNumber: remoteReward.invoiceNumber,
      orderId: remoteReward.orderId,
      transactionId: remoteReward.transactionId,
      voucherHeader: remoteReward.voucherHeader ?? undefined,
      documentId: remoteReward.documentId,
    };
  }

  public async getRewardInvoice(data: { rewardId: number; force: boolean }): Promise<string> {
    const customerReward = await this.resolveCustomerRewardForInvoice(data.rewardId);
    if (!customerReward) {
      throw new UnProcessableException('Customer Reward not found');
    }

    if (!customerReward.documentId || data.force) {
      const { fileName, pdfData } = await this.generateRewardInvoice(customerReward.customerId, data.rewardId);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await fs.promises.writeFile(fileName, pdfData as any, 'binary');
      return fileName;
    }

    const document = await Document.find(customerReward.documentId);
    const pdfData = await DocumentService.getPdfBufferFromS3(`reward/${document?.fileInfo?.storeName}`);
    const fileName = Utils.InvoiceFilename;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await fs.promises.writeFile(fileName, pdfData as any, 'binary');

    return fileName;
  }

  public async initiateTransactionRefund(
    authUser: Mobile,
    { orderId }: { orderId: string },
  ): Promise<RewardsRefundStatusResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const paymentTransaction = await PaymentTransaction.query().where({ orderId, customerId: customer.id }).first();

    if (!paymentTransaction) {
      throw new UnProcessableException('No transaction is in progress');
    }
    return this.initiateRewardsTransactionRefund({
      customerId: customer.id,
      transactionId: paymentTransaction.id,
    });
  }

  // New: called only by novio-reward-service's assignment worker (over HTTP,
  // via RewardServiceAuth) when voucher fulfillment fails and a cash refund
  // is required. Payment-domain only — no CustomerReward read/write here,
  // since that table is reward-service's own local data now; reward-service
  // updates its own CustomerReward/RewardsAssignmentQueueLog rows itself
  // once this call returns.
  public async initiateRewardServicePaymentRefund(data: {
    customerId: number;
    transactionId?: number;
    orderId?: string;
    refundReason?: string;
  }): Promise<RewardsRefundStatusResponseType> {
    const customer = await Customer.findOneBy({ id: data.customerId });
    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    // orderId is the only identifier reward-service has before a voucher's
    // assignment attempt has even started (CustomerReward, which carries the
    // numeric id, doesn't exist yet at that point) — the fulfillment-failure
    // caller still has and passes the numeric id directly, so this prefers
    // it when present rather than forcing every caller onto orderId.
    const paymentTransaction = data.transactionId
      ? await PaymentTransaction.findOneBy({ id: data.transactionId })
      : await PaymentTransaction.findOneBy({ orderId: data.orderId });
    if (!paymentTransaction) {
      throw new UnProcessableException('Transaction not found');
    }

    const { voucher } = paymentTransaction.meta;
    if (paymentTransaction.isRefunded) {
      return {
        transactionId: paymentTransaction.id,
        voucherId: paymentTransaction.voucherId,
        title: voucher?.brandName || '',
        amount: voucher?.amount ?? 0,
        logo: voucher?.logo as string,
        refundStatus:
          paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.REFUND
            ? RewardRefundStatus.SUCCESS
            : RewardRefundStatus.INITIATED,
        refundInitiationDate: paymentTransaction.meta?.refundInitiationDate as DateTime,
      };
    }

    await PaymentGateway.initiateTransactionRefund(paymentTransaction.customerId, paymentTransaction);
    const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
      refundInitiationDate: DateTime.now(),
      ...(data.refundReason ? { remark: data.refundReason } : {}),
    });

    await PaymentTransaction.updateOneBy(
      { id: paymentTransaction.id },
      {
        meta: paymentTransactionMeta,
        transactionStatus: PaymentTransactionStatusEnum.REFUND_INITIATED,
      },
    );

    await paymentTransaction.refresh();
    return {
      transactionId: paymentTransaction.id,
      voucherId: paymentTransaction.voucherId,
      title: voucher?.brandName as string,
      amount: paymentTransaction.amount,
      logo: voucher?.logo as string,
      refundStatus: RewardRefundStatus.INITIATED,
      refundInitiationDate: paymentTransaction.meta?.refundInitiationDate as DateTime,
    };
  }

  // Existing method — still used by other call sites that haven't been cut
  // over to novio-reward-service's assignment worker yet. Left unchanged;
  // its CustomerReward reads/writes now target customer-api's own,
  // increasingly-stale local copy of that table (see the migration-review
  // doc's open-items list).
  public async initiateRewardsTransactionRefund(data: {
    customerId: number;
    transactionId: number;
    response?: Record<string, unknown>;
    refundReason?: string;
  }): Promise<RewardsRefundStatusResponseType> {
    const customer = await Customer.findOneBy({ id: data.customerId });
    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    const paymentTransaction = await PaymentTransaction.findOneBy({ id: data.transactionId });
    if (!paymentTransaction) {
      throw new UnProcessableException('Transaction not found');
    }

    const { voucher } = paymentTransaction.meta;
    if (paymentTransaction.isRefunded) {
      return {
        transactionId: paymentTransaction.id,
        voucherId: paymentTransaction.voucherId,
        title: voucher?.brandName || '',
        amount: voucher?.amount ?? 0,
        logo: voucher?.logo as string,
        refundStatus:
          paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.REFUND
            ? RewardRefundStatus.SUCCESS
            : RewardRefundStatus.INITIATED,
        refundInitiationDate: paymentTransaction.meta?.refundInitiationDate as DateTime,
      };
    }

    // CustomerReward now lives in novio-reward-service — this check and the
    // status update below used to be local reads/writes against
    // customer-api's own copy of that table, which is stale/abandoned now
    // that reward-service writes its own.
    const rewardAssignmentStatus = await RewardServiceVoucherClient.getAssignmentStatus(
      paymentTransaction.customerId,
      paymentTransaction.id,
    );

    if (rewardAssignmentStatus.status === RewardsStatusEnum.ASSIGNED) {
      throw new UnProcessableException('Refund is not allowed for assigned rewards');
    }

    try {
      await PaymentGateway.initiateTransactionRefund(paymentTransaction.customerId, paymentTransaction);
      const callbackRespose = data?.response || {};
      const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
        refundInitiationDate: DateTime.now(),
        ...callbackRespose,
        ...(data.refundReason ? { remark: data.refundReason } : {}),
      });

      const rewardServicePromises: Promise<unknown>[] = [
        PaymentTransaction.updateOneBy(
          { id: paymentTransaction.id },
          {
            meta: paymentTransactionMeta,
            transactionStatus: PaymentTransactionStatusEnum.REFUND_INITIATED,
          },
        ),
      ];
      // Coin-ledger status has migrated to novio-reward-service; the
      // "no refund for completed transactions" guard now runs there too.
      if (paymentTransaction.rewardServiceTransactionId) {
        rewardServicePromises.push(
          RewardServiceBurnClient.markRefundInitiated(paymentTransaction.rewardServiceTransactionId),
        );
      }
      await Promise.all(rewardServicePromises);
      if (rewardAssignmentStatus.exists) {
        await RewardServiceVoucherClient.markRefundInitiated(paymentTransaction.customerId, paymentTransaction.id);
      }

      await paymentTransaction.refresh();
      return {
        transactionId: paymentTransaction.id,
        voucherId: paymentTransaction.voucherId,
        title: voucher?.brandName as string,
        amount: paymentTransaction.amount,
        logo: voucher?.logo as string,
        refundStatus: RewardRefundStatus.INITIATED,
        refundInitiationDate: paymentTransaction.meta?.refundInitiationDate as DateTime,
      };
    } catch (error) {
      throw error;
    }
  }

  public async generateRewardInvoice(
    customerId: number,
    customerRewardId: number,
  ): Promise<{ pdfData: Buffer; fileName: string }> {
    const customer = await Customer.query().where({ id: customerId }).preload('mobile').first();

    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    const customerReward = await this.resolveCustomerRewardForInvoice(customerRewardId);
    if (!customerReward) {
      throw new UnProcessableException('Reward not found');
    }

    let invoiceNumber = Number(customerReward.invoiceNumber);
    if (!invoiceNumber) {
      // Invoice numbers must stay globally sequential across the
      // local-legacy/reward-service boundary (GST compliance, no
      // duplicates) — both sides' current max are checked every time,
      // regardless of which side is assigning, or a legacy invoice
      // generated after reward-service has already assigned higher numbers
      // would collide with one already in use there (confirmed by a real
      // test during this fix — a collision IS what happens without this).
      const [lastCustomerRewardWithInvoiceNumber, remoteMax] = await Promise.all([
        CustomerReward.query()
          .whereRaw(`${CustomerReward.queryColumn('invoiceNumber')} IS NOT NULL`)
          .orderByRaw(`${CustomerReward.queryColumn('invoiceNumber')} DESC`)
          .first(),
        RewardServiceVoucherClient.getMaxInvoiceNumber(),
      ]);
      const localMax = lastCustomerRewardWithInvoiceNumber?.invoiceNumber
        ? Number(lastCustomerRewardWithInvoiceNumber?.invoiceNumber)
        : 0;
      const overallMaxPlusOne = Math.max(localMax, remoteMax) + 1;

      if (customerReward.isRemote) {
        invoiceNumber = await RewardServiceVoucherClient.assignInvoiceNumber(customerRewardId, overallMaxPlusOne);
      } else {
        invoiceNumber = overallMaxPlusOne;
        await CustomerReward.validateUpdate(customerRewardId, { invoiceNumber });
      }
    }

    const amount = customerReward.amount.toFixed(2);
    const rate = Number(amount);
    const taxableValue = Utils.rate(customerReward.amount);
    const cgst = Utils.cgst(rate);
    const sgst = Utils.sgst(rate);
    const igst = Utils.igst();
    const grandTotal = amount;
    const date = customerReward.createdAt.toFormat('dd/MM/yyyy');

    const invoiceSerialNumber = Utils.getRewardInvoiceSerialNumber({
      invoiceNumber,
      rewardDate: customerReward.createdAt,
    });

    const quantity = 1;
    const invoice: InvoiceDetails = {
      orderId: customerReward.orderId ?? undefined,
      contactNumber: customer.mobile.mobile,
      invoiceNo: invoiceSerialNumber,
      date: date,
      quantity: quantity,
      name: customer?.fullName,
      id: customer?.code,
      voucherName: customerReward.voucherHeader,
      rate: rate,
      amount: amount,
      taxableValue: taxableValue,
      cgst: cgst,
      sgst: sgst,
      igst: igst,
      grandTotal: grandTotal,
      sac: Utils.InvoiceSacNumber,
    };

    const orderId = customerReward.orderId || customerReward.transactionId;
    const name = Utils.InvoiceFilename;
    const pdfData = await CustomerService.generateInvoice(invoice);
    const fileName = `${customerReward.customerId}_${orderId}.pdf`;
    const document = await DocumentService.uploadPdfToS3({
      customerId,
      fileBuffer: pdfData,
      fileName,
      fileType: FileTypeEnum.INVOICE,
      productType: AirpayTransactionProductTypeEnum.REWARD,
    });

    if (customerReward.isRemote) {
      // Fire-and-forget cache update, now via the outbox instead of a bare
      // synchronous call — the customer already has pdfData in hand
      // regardless of whether this succeeds.
      const outboxEvent = await KafkaOutboxService.enqueueInvoiceDocumentSync({
        customerRewardId,
        documentId: document.id,
      });
      await KafkaOutboxService.tryPublish(outboxEvent);
    } else {
      await CustomerReward.validateUpdate(customerRewardId, { documentId: document.id });
    }

    return { pdfData, fileName: name };
  }

  public async getCustomerRewardsBalance(
    customerId: number,
    excludeTravelCoin = false,
  ): Promise<CustomerRewardBalanceType> {
    const currentDateStart = DateTime.now().startOf('day').toUTC().toSQL();
    // TRAVEL_PROMO_COINS_SOURCE and FLIGHTS are now also backfilled into
    // reward-service (see reward-summary:backfill-travel-coins) — their
    // local rows are stale duplicates from here on, same as the other
    // already-migrated sources, and must not be summed locally too, or
    // balances would double-count against RewardServiceReadClient's sum below.
    const migratedSources = ['SBM', 'UPI', 'DCB', 'IOB', TRAVEL_PROMO_COINS_SOURCE, RewardsSourceEnum.FLIGHTS];

    // This local query is now scoped to nothing genuinely local at all —
    // every RewardsSummary source has migrated to reward-service. Kept as a
    // real query (not a stub) only because the travelPromoCoins field below
    // (unread elsewhere, kept for API-shape compatibility) and the
    // excludeTravelCoin flag still exist; both now correctly resolve to 0
    // locally, since reward-service's balance already reflects it.
    const result = await RewardsSummary.query()
      .where(RewardsSummary.columnName('customerId'), customerId)
      .andWhereIn(RewardsSummary.columnName('status'), [RewardsSummaryStatusEnum.ACTIVE])
      .andWhere((whereQuery) => {
        whereQuery
          .andWhere((andWhere) => {
            andWhere
              .where(RewardsSummary.queryColumn('startDate'), '<=', currentDateStart as string)
              .andWhere(RewardsSummary.queryColumn('endDate'), '>=', currentDateStart as string);
          })
          .orWhereNull(RewardsSummary.queryColumn('endDate'));
      })
      .andWhereNotIn(RewardsSummary.columnName('source'), migratedSources)
      .andWhere((whereQuery) => {
        whereQuery
          .whereNot(RewardsSummary.columnName('type'), RewardsSummaryTypeEnum.PROMOTIONAL)
          .orWhere(RewardsSummary.columnName('source'), TRAVEL_PROMO_COINS_SOURCE);
      })
      .if(excludeTravelCoin, (ifQuery) => {
        ifQuery.andWhereNot(RewardsSummary.columnName('source'), TRAVEL_PROMO_COINS_SOURCE);
      })
      .select(
        Database.raw(
          `COALESCE(SUM(CASE WHEN ${RewardsSummary.columnName('type')} = ? THEN ${RewardsSummary.columnName(
            'balance',
          )} ELSE 0 END), 0) as promo_coins`,
          [RewardsSummaryTypeEnum.PROMOTIONAL],
        ),
        Database.raw(
          `COALESCE(SUM(CASE WHEN ${RewardsSummary.columnName('type')} != ? THEN ${RewardsSummary.columnName(
            'balance',
          )} ELSE 0 END), 0) as coins`,
          [RewardsSummaryTypeEnum.PROMOTIONAL],
        ),
        Database.raw(
          `COALESCE(SUM(CASE WHEN ${RewardsSummary.columnName('source')} = ? THEN ${RewardsSummary.columnName(
            'balance',
          )} ELSE 0 END), 0) as travel_promo_coins`,
          [TRAVEL_PROMO_COINS_SOURCE],
        ),
      )
      .pojo<{ promo_coins: string | number; coins: string | number; travel_promo_coins: string | number }>()
      .first();

    const remoteBalance = await RewardServiceReadClient.getCustomerRewardsBalance(customerId);

    return {
      promoCoins: Number(result?.promo_coins || 0) + remoteBalance.promoCoins,
      coins: Number(result?.coins || 0) + remoteBalance.coins,
      travelPromoCoins: Number(result?.travel_promo_coins || 0),
    };
  }

  private rewardsTransactionHistoryQueryCondition(
    andWhere: ModelQueryBuilderContract<typeof RewardsTransaction, RewardsTransactionResponseType>,
    status?: RewardsTransactionHistoryStatusFilterEnum,
  ): ModelQueryBuilderContract<typeof RewardsTransaction, RewardsTransactionResponseType> {
    switch (status) {
      case RewardsTransactionHistoryStatusFilterEnum.IN_PROGRESS:
        andWhere.where(RewardsTransaction.queryColumn('status'), RewardsTransactionStatusEnum.IN_PROGRESS);
        break;
      case RewardsTransactionHistoryStatusFilterEnum.FAILED:
        andWhere.where(RewardsTransaction.queryColumn('status'), RewardsTransactionStatusEnum.FAILED);
        break;
      case RewardsTransactionHistoryStatusFilterEnum.REFUND:
        // PARTIALLY_REFUNDED used to be further restricted to bookings whose
        // (locally-joined) bookingStatus was CANCELLED. BookingTransaction
        // now lives in reward-service — a SQL join across services isn't
        // possible, and filtering which PAGINATED rows match on a remote
        // field would need fetching extra pages and re-filtering in
        // application code. Scope widened instead: all PARTIALLY_REFUNDED
        // rows show under this filter now, not just cancelled-booking ones.
        andWhere.whereIn(RewardsTransaction.queryColumn('status'), [
          RewardsTransactionStatusEnum.REFUND_SUCCESS,
          RewardsTransactionStatusEnum.REFUND_INITIATED,
          RewardsTransactionStatusEnum.FULLY_REFUNDED,
          RewardsTransactionStatusEnum.PARTIALLY_REFUNDED,
        ]);
        break;
      case RewardsTransactionHistoryStatusFilterEnum.EXPIRED:
        andWhere
          .where(RewardsTransaction.queryColumn('status'), RewardsTransactionStatusEnum.COMPLETED)
          .andWhere(RewardsTransaction.queryColumn('purpose'), RewardsTransactionPurposeEnum.PROMO_EXPIRED);
        break;
      case RewardsTransactionHistoryStatusFilterEnum.CREDIT:
        andWhere.where(RewardsTransaction.queryColumn('type'), RewardsTransactionTypeEnum.CREDIT);
        break;
      default:
        andWhere
          .andWhereIn(RewardsTransaction.queryColumn('status'), [RewardsTransactionStatusEnum.COMPLETED])
          .andWhereIn(RewardsTransaction.queryColumn('purpose'), [
            RewardsTransactionPurposeEnum.VOUCHER_PURCHASE,
            RewardsTransactionPurposeEnum.FLIGHT_BOOKING,
            RewardsTransactionPurposeEnum.HOTEL_BOOKING,
          ]);
        break;
    }
    return andWhere;
  }

  public getHeadTitleForTransactionHistory(
    type: RewardsTransactionTypeEnum,
    purpose: RewardsTransactionPurposeEnum,
    promoDisplayMessage?: string,
    source?: string,
  ): string | null {
    if (type === RewardsTransactionTypeEnum.CREDIT) {
      if (purpose === RewardsTransactionPurposeEnum.PROMO_EARNED) {
        if (source === TRAVEL_PROMO_COINS_SOURCE) {
          return 'novio travel promo coins';
        }
        if (promoDisplayMessage?.trim()) {
          return promoDisplayMessage.trim();
        }
        return 'Promotional Coin rewards';
      } else if (purpose === RewardsTransactionPurposeEnum.FLIGHT_EARNED) {
        return 'novio flight booking';
      } else if (
        [
          RewardsTransactionPurposeEnum.UPI_P2P_EARNED,
          RewardsTransactionPurposeEnum.UPI_P2M_EARNED,
          RewardsTransactionPurposeEnum.UPI_CO_BRAND_P2M_EARNED,
        ].includes(purpose)
      ) {
        return 'novio UPI';
      } else if (purpose === RewardsTransactionPurposeEnum.REFUND) {
        return 'Refund';
      } else {
        return 'novio Card Rewards';
      }
    }
    if (purpose === RewardsTransactionPurposeEnum.PROMO_EXPIRED) {
      if (source === TRAVEL_PROMO_COINS_SOURCE) {
        return 'novio travel promo coins';
      }
      return 'Promotional Coins';
    }
    if (purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING) {
      return 'novio flight booking';
    }
    return null;
  }

  public getLogoForTransactionHistory(
    type: RewardsTransactionTypeEnum,
    purpose: RewardsTransactionPurposeEnum,
    source?: string,
  ): string | null {
    // DEBIT transactions
    if (type === RewardsTransactionTypeEnum.DEBIT) {
      if (purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING) {
        return Utils.TRANSACTION_LOGO_FLIGHT_BOOKING;
      }
      if (purpose === RewardsTransactionPurposeEnum.HOTEL_BOOKING) {
        return Utils.TRANSACTION_LOGO_HOTEL_BOOKING;
      }
      if (purpose === RewardsTransactionPurposeEnum.VOUCHER_PURCHASE) {
        return Utils.TRANSACTION_LOGO_VOUCHER_PURCHASE;
      }
      if (purpose === RewardsTransactionPurposeEnum.PROMO_EXPIRED) {
        if (source === TRAVEL_PROMO_COINS_SOURCE) {
          return Utils.TRANSACTION_LOGO_FLIGHT_EARNED;
        }
        return Utils.TRANSACTION_LOGO_PROMO_EXPIRED;
      }
      return null;
    }

    // CREDIT transactions
    if (purpose === RewardsTransactionPurposeEnum.PROMO_EARNED) {
      if (source === TRAVEL_PROMO_COINS_SOURCE) {
        return Utils.TRANSACTION_LOGO_FLIGHT_EARNED;
      }
      return Utils.TRANSACTION_LOGO_PROMOTIONAL_COINS;
    }
    if (purpose === RewardsTransactionPurposeEnum.PROMO_EXPIRED) {
      if (source === TRAVEL_PROMO_COINS_SOURCE) {
        return Utils.TRANSACTION_LOGO_FLIGHT_EARNED;
      }
      return Utils.TRANSACTION_LOGO_PROMO_EXPIRED;
    }
    if (purpose === RewardsTransactionPurposeEnum.FLIGHT_EARNED) {
      return Utils.TRANSACTION_LOGO_FLIGHT_EARNED;
    }

    if (
      [
        RewardsTransactionPurposeEnum.UPI_P2M_EARNED,
        RewardsTransactionPurposeEnum.UPI_P2P_EARNED,
        RewardsTransactionPurposeEnum.UPI_CO_BRAND_P2M_EARNED,
      ].includes(purpose)
    ) {
      return Utils.TRANSACTION_LOGO_UPI;
    }
    // REWARDS_EARNED — distinguish by source (SBM vs DCB)
    if (purpose === RewardsTransactionPurposeEnum.REWARDS_EARNED) {
      if (source === RewardsSourceEnum.SBM) {
        return Utils.TRANSACTION_LOGO_SBM_SPEND_REWARDS;
      } else if (source === RewardsSourceEnum.DCB) {
        return Utils.TRANSACTION_LOGO_DCB_SPEND_REWARDS;
      }
    }

    return null;
  }

  private normalizeTransactionAmount(amount?: number | string | null): number | null {
    if (amount === null || amount === undefined || amount === '') {
      return null;
    }

    const parsedAmount = Number(amount);

    if (Number.isNaN(parsedAmount)) {
      return null;
    }

    return Math.round(parsedAmount);
  }

  // BookingTransaction now lives in reward-service — bridge instead of a
  // local query that silently returned nothing for any post-migration
  // booking, leaving FLIGHT_EARNED/FLIGHT_BOOKING history rows showing
  // stale/approximate amounts instead of the authoritative booking amount.
  private async getBookingFinalAmountById(bookingTransactionIds: number[]): Promise<Map<number, number | null>> {
    const bookingDataById = await RewardServiceReadClient.getBookingTransactionsBatch(bookingTransactionIds);
    return new Map(
      Array.from(bookingDataById.entries()).map(([id, data]) => [
        id,
        this.normalizeTransactionAmount(data.finalAmount),
      ]),
    );
  }

  private async hydrateFlightEarnedTransactionAmounts(transactions: RewardsTransactionResponseType[]): Promise<void> {
    const flightEarnedTransactions = transactions.filter(
      (transaction) => transaction.purpose === RewardsTransactionPurposeEnum.FLIGHT_EARNED,
    );

    if (flightEarnedTransactions.length === 0) {
      return;
    }

    const bookingTransactionIds = [
      ...new Set(
        flightEarnedTransactions
          .map((transaction) => transaction.bookingTransactionId)
          .filter((bookingTransactionId): bookingTransactionId is number => !!bookingTransactionId),
      ),
    ];

    if (bookingTransactionIds.length === 0) {
      return;
    }

    const bookingAmountById = await this.getBookingFinalAmountById(bookingTransactionIds);

    flightEarnedTransactions.forEach((transaction) => {
      if (transaction.bookingTransactionId) {
        const bookingAmount = bookingAmountById.get(transaction.bookingTransactionId);
        transaction.amount = this.normalizeTransactionAmount(bookingAmount ?? transaction.amount);
      }
    });
  }

  private async hydrateCompletedFlightBookingTransactionAmounts(
    transactions: RewardsTransactionResponseType[],
  ): Promise<void> {
    const bookingTransactionIds = [
      ...new Set(
        transactions
          .filter(
            (transaction) =>
              transaction.status === RewardsTransactionStatusEnum.COMPLETED &&
              transaction.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING &&
              !!transaction.bookingTransactionId,
          )
          .map((transaction) => transaction.bookingTransactionId as number),
      ),
    ];

    if (bookingTransactionIds.length === 0) {
      return;
    }

    const bookingAmountById = await this.getBookingFinalAmountById(bookingTransactionIds);

    transactions.forEach((transaction) => {
      if (
        transaction.status === RewardsTransactionStatusEnum.COMPLETED &&
        transaction.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING &&
        transaction.bookingTransactionId
      ) {
        const amount = bookingAmountById.get(transaction.bookingTransactionId);
        if (amount !== undefined) {
          transaction.amount = amount;
        }
      }
    });
  }

  private getBookingRefundHistoryTotals(
    meta?: BookingTransaction['meta'],
    status?: RewardsTransactionStatusEnum,
  ): { amount: number; coins: number } | null {
    const rawRefundDetails = meta?.refundDetails;

    if (!rawRefundDetails || rawRefundDetails.length === 0) {
      return null;
    }

    // Normalize: resolve generic fields from legacy airpay* fields
    const refundDetails = rawRefundDetails.map((entry) => ({
      ...entry,
      refundStatus: entry.refundStatus ?? entry.airpayRefundStatus,
    }));

    let filteredDetails = refundDetails;

    if (status === RewardsTransactionStatusEnum.REFUND_INITIATED) {
      // Show totals for entries that are pending gateway confirmation
      filteredDetails = refundDetails.filter(
        (refundDetail) => refundDetail.refundStatus !== PaymentRefundStatusEnum.SUCCESS,
      );
    } else if (
      status === RewardsTransactionStatusEnum.PARTIALLY_REFUNDED ||
      status === RewardsTransactionStatusEnum.FULLY_REFUNDED
    ) {
      // Show totals only for entries where refund is actually completed
      filteredDetails = refundDetails.filter(
        (refundDetail) =>
          (refundDetail.cashRefund ?? 0) === 0 || refundDetail.refundStatus === PaymentRefundStatusEnum.SUCCESS,
      );
    }

    if (filteredDetails.length === 0) {
      return null;
    }

    return filteredDetails.reduce(
      (totals, refundDetail) => {
        totals.amount += refundDetail.cashRefund ?? 0;
        totals.coins += refundDetail.coinsReleased ?? 0;

        return totals;
      },
      { amount: 0, coins: 0 },
    );
  }

  private async hydrateFlightBookingRefundTransactionAmounts(
    transactions: RewardsTransactionResponseType[],
  ): Promise<void> {
    const refundStatuses = [
      RewardsTransactionStatusEnum.REFUND_INITIATED,
      RewardsTransactionStatusEnum.PARTIALLY_REFUNDED,
      RewardsTransactionStatusEnum.FULLY_REFUNDED,
    ];

    const refundTransactions = transactions.filter(
      (transaction) =>
        transaction.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING &&
        !!transaction.bookingTransactionId &&
        refundStatuses.includes(transaction.status),
    );

    const bookingTransactionIds = [...new Set(refundTransactions.map((t) => t.bookingTransactionId as number))];

    if (bookingTransactionIds.length === 0) {
      return;
    }

    // BookingTransaction now lives in reward-service — bridge instead of a
    // local query that silently found nothing for any post-migration
    // booking, leaving refunded-booking history entries with no refund
    // totals overlay at all (amount/coins reflecting only the stale
    // RewardsTransaction row, not reward-service's authoritative refundDetails).
    const bookingDataById = await RewardServiceReadClient.getBookingTransactionsBatch(bookingTransactionIds);
    const bookingMetaById = new Map(
      Array.from(bookingDataById.entries()).map(([id, data]) => [
        id,
        {
          amountRefunded: this.normalizeTransactionAmount(data.amountRefunded),
          meta: data.meta ?? undefined,
        },
      ]),
    );

    transactions.forEach((transaction) => {
      if (
        transaction.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING &&
        transaction.bookingTransactionId &&
        refundStatuses.includes(transaction.status)
      ) {
        const bookingData = bookingMetaById.get(transaction.bookingTransactionId);
        const refundTotals = this.getBookingRefundHistoryTotals(bookingData?.meta, transaction.status);

        if (refundTotals && (refundTotals.amount > 0 || refundTotals.coins > 0)) {
          const normalizedRefundAmount = this.normalizeTransactionAmount(refundTotals.amount);
          transaction.amount =
            transaction.status === RewardsTransactionStatusEnum.FULLY_REFUNDED
              ? bookingData?.amountRefunded ?? normalizedRefundAmount
              : normalizedRefundAmount;
          transaction.coins = refundTotals.coins;
        }
      }
    });
  }

  // Replaces the SQL leftJoin against BookingTransaction this query used to
  // do directly — now a separate service, so bookingReference/onArrivalOrderId
  // are overlaid post-fetch instead. Every FLIGHT_BOOKING/FLIGHT_EARNED row on
  // the page is covered (not just one purpose/status), since both fields are
  // purely display data with no filtering implications.
  private async hydrateFlightBookingReferenceFields(transactions: RewardsTransactionResponseType[]): Promise<void> {
    const flightTransactions = transactions.filter(
      (transaction) =>
        [RewardsTransactionPurposeEnum.FLIGHT_BOOKING, RewardsTransactionPurposeEnum.FLIGHT_EARNED].includes(
          transaction.purpose,
        ) && !!transaction.bookingTransactionId,
    );

    const bookingTransactionIds = [
      ...new Set(flightTransactions.map((transaction) => transaction.bookingTransactionId as number)),
    ];

    if (bookingTransactionIds.length === 0) {
      return;
    }

    const bookingDataById = await RewardServiceReadClient.getBookingTransactionsBatch(bookingTransactionIds);

    flightTransactions.forEach((transaction) => {
      const bookingData = bookingDataById.get(transaction.bookingTransactionId as number);
      if (bookingData) {
        transaction.bookingReference = bookingData.bookingReference ?? undefined;
        transaction.onArrivalOrderId = bookingData.onArrivalOrderId ?? undefined;
      }
    });
  }

  public async getRewardsTransactionHistory(
    authUser: Mobile,
    page: number,
    limit: number,
    status?: RewardsTransactionHistoryStatusFilterEnum,
  ): Promise<SimplePaginatorContract<RewardsTransactionResponseType>> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const rewardsTransactions = await RewardsTransaction.query()
      .distinct()
      .from(RewardsTransaction.table)
      .leftJoin(
        PaymentTransaction.table,
        RewardsTransaction.queryColumn('transactionId'),
        PaymentTransaction.queryColumn('id'),
      )
      // BookingTransaction now lives in reward-service — a cross-service SQL
      // join isn't possible. bookingReference/onArrivalOrderId are instead
      // overlaid post-fetch, in the same hydration pass as the other
      // booking-sourced fields below (hydrateFlightBookingReferenceFields).
      .pojo<RewardsTransactionResponseType>()
      .select([
        RewardsTransaction.queryColumn('id'),
        RewardsTransaction.queryColumn('customerId'),
        RewardsTransaction.queryColumn('transactionId'),
        `${RewardsTransaction.queryColumn('transactionId')} as airpayTransactionId`,
        `${RewardsTransaction.queryColumn('voucherId')} as voucherId`,
        RewardsTransaction.queryColumn('amount'),
        RewardsTransaction.queryColumn('coins'),
        RewardsTransaction.queryColumn('type'),
        RewardsTransaction.queryColumn('purpose'),
        RewardsTransaction.queryColumn('source'),
        RewardsTransaction.queryColumn('displayMessage'),
        RewardsTransaction.queryColumn('status'),
        RewardsTransaction.queryColumn('meta'),
        RewardsTransaction.queryColumn('createdAt'),
        PaymentTransaction.queryColumn('orderId'),
        `${RewardsTransaction.queryColumn('bookingTransactionId')} as bookingTransactionId`,
        Database.raw(`CASE WHEN ${PaymentTransaction.queryColumn(
          'meta',
        )} -> 'transactionCallbackResponse' -> 'APTRANSACTIONID' is not null THEN
        ${PaymentTransaction.queryColumn('meta')} -> 'transactionCallbackResponse' -> 'APTRANSACTIONID'
        ELSE
        ${PaymentTransaction.queryColumn('meta')} -> 'transactionStatusUpdateResponse' -> 'APTRANSACTIONID'  
          END AS "airpayId"
        `),
        Database.raw(`CASE
          WHEN ${PaymentTransaction.queryColumn('paymentGateway')} = '${PaymentGatewayEnum.PAYU}' THEN
            COALESCE(
              ${PaymentTransaction.queryColumn('meta')} -> 'payuCallbackResponse' ->> 'mihpayid',
               jsonb_extract_path_text(
                ${PaymentTransaction.queryColumn('meta')}::jsonb,
                'payuVerifyPaymentResponse',
                'transactionDetails',
                ${PaymentTransaction.queryColumn('orderId')},
                'mihpayid'
              )
            )
          ELSE
            COALESCE(
              ${PaymentTransaction.queryColumn('meta')} -> 'transactionCallbackResponse' ->> 'APTRANSACTIONID',
              ${PaymentTransaction.queryColumn('meta')} -> 'transactionStatusUpdateResponse' ->> 'APTRANSACTIONID'
            )
        END AS "paymentId"`),
        Database.raw(`CASE WHEN ${RewardsTransaction.queryColumn('status')} = '${
          RewardsTransactionStatusEnum.COMPLETED
        }' 
        and ${RewardsTransaction.queryColumn('purpose')} = '${
          RewardsTransactionPurposeEnum.VOUCHER_PURCHASE
        }' THEN true ELSE false END as "canViewVoucherDetails"`),
        Database.raw(
          `CASE WHEN ${RewardsTransaction.queryColumn('purpose')} = '${
            RewardsTransactionPurposeEnum.FLIGHT_BOOKING
          }' THEN true ELSE false END as "canViewBookingDetails"`,
        ),
      ])
      .where(RewardsTransaction.queryColumn('customerId'), customer.id)
      .andWhere(RewardsTransaction.queryColumn('isDeleted'), false)
      .if(status, (ifQuery) => {
        this.rewardsTransactionHistoryQueryCondition(ifQuery, status);
      })
      .orderBy(RewardsTransaction.queryColumn('createdAt'), 'desc')
      .paginate(page, limit);

    const transactions = rewardsTransactions.all();

    await this.hydrateFlightEarnedTransactionAmounts(transactions);
    await this.hydrateCompletedFlightBookingTransactionAmounts(transactions);
    await this.hydrateFlightBookingRefundTransactionAmounts(transactions);
    await this.hydrateFlightBookingReferenceFields(transactions);

    // Batch fetch all rewards summaries for promo transactions
    const promoTransactionIds = transactions
      .filter((transaction) =>
        [RewardsTransactionPurposeEnum.PROMO_EARNED, RewardsTransactionPurposeEnum.PROMO_EXPIRED].includes(
          transaction.purpose,
        ),
      )
      .map((transaction) => transaction.id);

    const rewardsSummaryMap = new Map<number, { startDate: DateTime | null; endDate: DateTime | null }>();
    if (promoTransactionIds.length > 0) {
      const rewardsSummaries = await RewardsTransactionBreakup.query()
        .innerJoin(
          RewardsSummary.table,
          RewardsTransactionBreakup.queryColumn('rewardsSummaryId'),
          RewardsSummary.queryColumn('id'),
        )
        .whereIn(RewardsTransactionBreakup.queryColumn('rewardsTransactionId'), promoTransactionIds)
        .andWhere(RewardsTransactionBreakup.queryColumn('isDeleted'), false)
        .pojo<{ startDate: DateTime | null; endDate: DateTime | null; rewardsTransactionId: number }>()
        .select(
          `${RewardsSummary.queryColumn('startDate')} as startDate`,
          `${RewardsSummary.queryColumn('endDate')} as endDate`,
          `${RewardsTransactionBreakup.queryColumn('rewardsTransactionId')} as rewardsTransactionId`,
        );

      for (const summary of rewardsSummaries) {
        rewardsSummaryMap.set(summary.rewardsTransactionId, {
          startDate: summary.startDate,
          endDate: summary.endDate,
        });
      }
    }

    const voucherIds = [...new Set(transactions.map((transaction) => transaction.voucherId).filter(Boolean))];

    const voucherAssetMap = await this.getVoucherAssetMap(voucherIds);

    // Collect airpay transactions for queue processing
    const paymentTransactionsForQueue: number[] = [];

    const data: RewardsTransactionResponseType[] = [];

    for (const rewardsTransaction of transactions) {
      // Handle IN_PROGRESS status - collect for batch processing
      if (
        rewardsTransaction.status === RewardsTransactionStatusEnum.IN_PROGRESS &&
        rewardsTransaction.transactionId &&
        rewardsTransaction.purpose === RewardsTransactionPurposeEnum.VOUCHER_PURCHASE
      ) {
        paymentTransactionsForQueue.push(rewardsTransaction.transactionId);
      }

      // Handle promo transactions - use batch-fetched cached data
      if (
        [RewardsTransactionPurposeEnum.PROMO_EARNED, RewardsTransactionPurposeEnum.PROMO_EXPIRED].includes(
          rewardsTransaction.purpose,
        )
      ) {
        const rewardsSummary = rewardsSummaryMap.get(rewardsTransaction.id);
        rewardsTransaction.startDate = rewardsSummary?.startDate || null;
        rewardsTransaction.endDate = rewardsSummary?.endDate || null;
      }

      // Store original source for logo determination before transformation
      const originalSource = rewardsTransaction.source;

      rewardsTransaction.title = this.getHeadTitleForTransactionHistory(
        rewardsTransaction.type,
        rewardsTransaction.purpose,
        rewardsTransaction.displayMessage || rewardsTransaction.meta?.remark,
        originalSource,
      );

      rewardsTransaction.logo = this.getLogoForTransactionHistory(
        rewardsTransaction.type,
        rewardsTransaction.purpose,
        originalSource,
      );

      // Transform source to display string after logo is determined
      rewardsTransaction.source =
        rewardsTransaction.source === RewardsSourceEnum.SBM
          ? 'SBM novio Credit Card'
          : rewardsTransaction.source === RewardsSourceEnum.UPI
          ? 'novio UPI'
          : rewardsTransaction.source === RewardsSourceEnum.DCB
          ? 'DCB novio Credit Card'
          : rewardsTransaction.source === RewardsSourceEnum.FLIGHTS
          ? 'novio flight booking'
          : rewardsTransaction.source;

      const voucherId = rewardsTransaction.voucherId || rewardsTransaction.meta?.voucher?.id;
      const voucherAsset = voucherId ? voucherAssetMap.get(voucherId) : undefined;
      if (voucherAsset) {
        const latestLogo = voucherAsset.logo || rewardsTransaction.meta?.voucher?.logo || null;
        rewardsTransaction.logo = latestLogo;
        if (rewardsTransaction.meta?.voucher) {
          if (latestLogo) {
            rewardsTransaction.meta.voucher.logo = latestLogo;
          }
          if (voucherAsset.voucherBanner) {
            rewardsTransaction.meta.voucher.voucherBanner = voucherAsset.voucherBanner;
          }
          if (voucherAsset.voucherCardBanner) {
            rewardsTransaction.meta.voucher.voucherCardBanner = voucherAsset.voucherCardBanner;
          }
        }
      } else if (rewardsTransaction.meta?.voucher) {
        rewardsTransaction.logo = rewardsTransaction.meta.voucher.logo;
      }

      if (
        rewardsTransaction.status === RewardsTransactionStatusEnum.PARTIALLY_REFUNDED ||
        rewardsTransaction.status === RewardsTransactionStatusEnum.FULLY_REFUNDED
      ) {
        rewardsTransaction.status = RewardsTransactionStatusEnum.REFUND_SUCCESS;
      }

      data.push(rewardsTransaction);
    }

    // Batch process queue items asynchronously without blocking response
    if (paymentTransactionsForQueue.length > 0) {
      Promise.all(
        paymentTransactionsForQueue.map(async (transactionId) => {
          const paymentTransaction = await PaymentTransaction.find(transactionId);
          if (paymentTransaction) {
            await PaymentStatusQueue.send({
              transactionId: paymentTransaction.id,
              status: paymentTransaction.transactionStatus,
              paymentGateway: paymentTransaction.paymentGateway,
            });
          }
        }),
      ).catch((error) => {
        MonitoringService.logMetric({
          code: MonitoringCode.REWARD_ASSIGNMENT_QUEUE,
          status: 'error',
          error: {
            messages: Utils.collectionToString(error as Record<string, unknown>),
          },
          payload: {
            transactionId: paymentTransactionsForQueue,
          },
        });
      });
    }

    // Every migrated source (SBM/DCB/IOB/UPI/Promo/BURN) now writes its
    // transaction history to reward-service, not here — this local query
    // above only ever sees OnArrival's own rows going forward, plus
    // whatever pre-migration history was never deleted locally. Merge in
    // reward-service's own copy (which includes that same pre-migration
    // history too, via the one-time backfill) so post-migration activity
    // actually shows up. This is an approximate merge — page N is built by
    // fetching page N from both sources and re-sorting, not a true
    // cross-service keyset merge, so a row can occasionally land one page
    // off near a source-transition boundary.
    const remoteHistory = await RewardServiceReadClient.getTransactionHistory(customer.id, page, limit, status);
    // Coerced to Number on both sides — legacyId comes back through JSON as
    // a string (bigint serialization), while local ids are plain numbers;
    // comparing them as-is silently never matches, which was a real bug
    // caught by testing against real data (both the remote row and its
    // local legacy duplicate showed up in the same merged page).
    const localIds = new Set(data.map((t) => Number(t.id)));
    const remoteOrderIds = remoteHistory.data.map((t) => t.orderId).filter(Boolean) as string[];
    const remotePaymentTransactions = remoteOrderIds.length
      ? await PaymentTransaction.query().whereIn(PaymentTransaction.queryColumn('orderId'), remoteOrderIds)
      : [];
    const paymentTransactionByOrderId = new Map(remotePaymentTransactions.map((pt) => [pt.orderId, pt]));

    const mappedRemote: RewardsTransactionResponseType[] = remoteHistory.data
      // Skip anything whose legacyId is already present in the local
      // result set — same historical row, local's version (with its own
      // voucher-asset refresh already applied) wins.
      .filter((t) => !t.legacyId || !localIds.has(Number(t.legacyId)))
      .map((t) => {
        const paymentTransaction = t.orderId ? paymentTransactionByOrderId.get(t.orderId) : undefined;
        return {
          id: t.id,
          customerId: customer.id,
          airpayTransactionId: paymentTransaction?.id ?? 0,
          transactionId: paymentTransaction?.id ?? 0,
          voucherId: t.voucherId ?? '',
          amount: t.amount,
          coins: t.coins,
          type: t.type as RewardsTransactionTypeEnum,
          purpose: t.purpose as RewardsTransactionPurposeEnum,
          source: t.source ?? '',
          displayMessage: t.displayMessage ?? undefined,
          status: t.status as RewardsTransactionStatusEnum,
          meta: (t.meta ?? {}) as RewardsTransaction['meta'],
          createdAt: DateTime.fromISO(t.createdAt),
          startDate: t.startDate ? DateTime.fromISO(t.startDate) : null,
          endDate: t.endDate ? DateTime.fromISO(t.endDate) : null,
          canViewVoucherDetails: t.canViewVoucherDetails,
          canViewBookingDetails: false,
          orderId: paymentTransaction?.orderId ?? '',
          airpayId: (paymentTransaction?.meta?.transactionCallbackResponse?.APTRANSACTIONID ||
            paymentTransaction?.meta?.transactionStatusUpdateResponse?.APTRANSACTIONID) as number,
          paymentId:
            (paymentTransaction?.meta?.payuCallbackResponse?.mihpayid as string) ||
            (paymentTransaction?.meta?.transactionCallbackResponse?.APTRANSACTIONID as unknown as string) ||
            null,
          title: t.title,
          logo: t.logo,
        } as unknown as RewardsTransactionResponseType;
      });

    const mergedData = [...data, ...mappedRemote]
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
      .slice(0, limit);

    return new SimplePaginator(
      rewardsTransactions.total + Number(remoteHistory.meta?.total ?? 0),
      rewardsTransactions.perPage,
      rewardsTransactions.currentPage,
      ...mergedData,
    );
  }

  public async getPromoCoinsNotificationStatus(authUser: Mobile): Promise<PromoCoinsNotificationStatusResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const promoCoins = await PromotionalCoin.query()
      .sum(`${PromotionalCoin.columnName('rewardPoints')} as coins`)
      .pojo<{ coins: number }>()
      .where(PromotionalCoin.columnName('customerId'), customer.id)
      .andWhere(PromotionalCoin.columnName('isNotified'), false)
      .first();

    return {
      promoCoins: promoCoins?.coins || 0,
      canShow: promoCoins?.coins ? true : false,
    };
  }

  public async updatePromoCoinsNotificationStatus(authUser: Mobile, hasViewed: boolean): Promise<SuccessType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    await PromotionalCoin.query()
      .update({ isNotified: hasViewed })
      .where(PromotionalCoin.columnName('customerId'), customer.id)
      .andWhere(PromotionalCoin.columnName('isNotified'), false);

    return {
      success: true,
    };
  }

  // Builds the voucher-assignment-trigger payload and writes it as a
  // transactional-outbox row in the SAME trx as the PaymentTransaction status
  // update that precedes this call (see AirpayService/PayuService's SUCCESS
  // handling) — never call this outside that trx, and never call it directly
  // follow by a bare producer.send(): a publish failure right after the
  // status commits must be recoverable, not silently lost. Call
  // KafkaOutboxService.tryPublish() with the returned row AFTER the trx
  // commits.
  public async enqueueVoucherAssignmentOutbox(
    trx: TransactionClientContract,
    paymentTransaction: PaymentTransaction,
  ): Promise<KafkaOutboxEvent> {
    const customer = await Customer.query()
      .where({ id: paymentTransaction.customerId })
      .preload('mobile')
      .useTransaction(trx)
      .first();

    const payload: RewardServiceVoucherAssignmentTriggerPayloadType = {
      customerId: paymentTransaction.customerId,
      voucherId: paymentTransaction.voucherId,
      transactionId: paymentTransaction.id,
      voucherPartner: paymentTransaction.meta?.voucher?.partner as VoucherPartnerEnum,
      rewardTransactionId: paymentTransaction.rewardServiceTransactionId ?? null,
      customerName: customer?.fullName ?? null,
      mobileNumber: customer?.mobile?.mobile ? String(customer.mobile.mobile) : null,
    };

    return KafkaOutboxService.enqueueVoucherAssignmentTrigger(trx, paymentTransaction.id, payload);
  }

  public async handleVoucherAssignmentAndPaymentStatusEvent({
    paymentTransaction,
    status,
    airpayResponse,
    payuResponse,
  }: {
    paymentTransaction: PaymentTransaction;
    status: PaymentTransactionStatusEnum;
    airpayResponse?: Partial<OrderConfirmationResponseDataType | AirpayTransactionCallbackApiResponseType>;
    payuResponse?: Partial<VerifyPaymentResponseDataType> | PayUWebhookPayloadType;
  }): Promise<void> {
    // The SUCCESS voucher-assignment trigger is no longer sent from here —
    // it's enqueued via enqueueVoucherAssignmentOutbox() inside the same
    // transaction as the PaymentTransaction status update, by the caller
    // (AirpayService/PayuService), and published right after that trx
    // commits. See KafkaOutboxService for why: a bare producer.send() here
    // could fail silently after the status already committed, with no retry
    // path — exactly the dual-write gap this outbox replaces.
    await this.handleRewardsTransactionPaymentStatusEvent({ paymentTransaction, status, airpayResponse, payuResponse });
  }

  public async handleRewardsTransactionPaymentStatusEvent({
    paymentTransaction,
    status,
    airpayResponse,
    payuResponse,
  }: {
    paymentTransaction: PaymentTransaction;
    status: PaymentTransactionStatusEnum;
    airpayResponse?: Partial<OrderConfirmationResponseDataType | AirpayTransactionCallbackApiResponseType>;
    payuResponse?: Partial<VerifyPaymentResponseDataType | PayUWebhookPayloadType>;
  }): Promise<void> {
    if (paymentTransaction.meta?.voucher) {
      const { voucher } = paymentTransaction.meta;

      let transactionPaymentStatus: string | undefined;
      let transactionStatus: string | undefined;

      if (payuResponse) {
        transactionPaymentStatus =
          (payuResponse as PayUWebhookPayloadType).unmappedstatus || (payuResponse.status as string);
        transactionStatus = (payuResponse as PayUWebhookPayloadType).status as string;
      } else if (airpayResponse) {
        transactionPaymentStatus = airpayResponse?.TRANSACTIONPAYMENTSTATUS;
        transactionStatus = airpayResponse?.TRANSACTIONSTATUS;
      }

      const eventData = {
        brandName: voucher.brandName,
        voucherValue: voucher.denomination,
        discount: voucher.savings,
        amountPaid: voucher.amount,
        novioCoinsRedeemed: voucher.coins,
        transactionPaymentStatus,
        transactionStatus,
        paymentStatus: status.toLowerCase(),
      };

      Event.emit('clevertap:novio_coins_payment_status', {
        ...eventData,
        customerId: paymentTransaction.customerId,
        step: CleverTapEventEnum.CT_NOVIO_COINS_PAYMENT_STATUS,
      });
      Event.emit('mixpanel:novio_coins_payment_status', {
        ...eventData,
        customerId: paymentTransaction.customerId,
        step: MixPanelEventsEnum.MP_NOVIO_COINS_PAYMENT_STATUS,
      });
    }
  }

  // Coin-ledger transaction history has migrated to novio-reward-service for
  // REWARDS_EARNED (exclusively SBM/DCB/IOB now) and non-travel-promo
  // PROMO_EARNED. Local queries here are scoped to what's still genuinely
  // local (OnArrival's Travel Promo Coins), then added to reward-service's
  // number — never both counted for the same row.
  private async getLocalOnlyMonthEarnedCoins(
    customerId: number,
    monthOffset: '0' | '1',
  ): Promise<{ promoEarned: number; rewardsEarned: number }> {
    const result = await RewardsTransaction.query()
      .where('customer_id', customerId)
      .andWhere('status', RewardsTransactionStatusEnum.COMPLETED)
      .andWhere('is_deleted', false)
      .andWhere('type', RewardsTransactionTypeEnum.CREDIT)
      .andWhereNot(RewardsTransaction.columnName('purpose'), RewardsTransactionPurposeEnum.REWARDS_EARNED)
      .andWhere((query) => {
        query
          .whereNot(RewardsTransaction.columnName('purpose'), RewardsTransactionPurposeEnum.PROMO_EARNED)
          .orWhere(RewardsTransaction.columnName('source'), TRAVEL_PROMO_COINS_SOURCE);
      })
      .andWhereRaw(
        `DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '${monthOffset} month')`,
      )
      .select(
        Database.raw(`
        SUM(CASE WHEN purpose = '${RewardsTransactionPurposeEnum.PROMO_EARNED}' THEN coins ELSE 0 END) AS promo_earned,
        SUM(CASE WHEN purpose = '${RewardsTransactionPurposeEnum.REWARDS_EARNED}' THEN coins ELSE 0 END) AS rewards_earned
      `),
      )
      .pojo<{ promo_earned: string | number; rewards_earned: string | number }>()
      .first();

    return {
      promoEarned: Number(result?.promo_earned || 0),
      rewardsEarned: Number(result?.rewards_earned || 0),
    };
  }

  public async getCurrentMonthEarnedCoins(customerId: number): Promise<{ promoEarned: number; rewardsEarned: number }> {
    const [local, remote] = await Promise.all([
      this.getLocalOnlyMonthEarnedCoins(customerId, '0'),
      RewardServiceReadClient.getMonthEarnedCoins(customerId, 'current'),
    ]);

    return {
      promoEarned: local.promoEarned + remote.promoEarned,
      rewardsEarned: local.rewardsEarned + remote.rewardsEarned,
    };
  }

  public async getPreviousMonthEarnedCoins(
    customerId: number,
  ): Promise<{ promoEarned: number; rewardsEarned: number }> {
    const [local, remote] = await Promise.all([
      this.getLocalOnlyMonthEarnedCoins(customerId, '1'),
      RewardServiceReadClient.getMonthEarnedCoins(customerId, 'previous'),
    ]);

    return {
      promoEarned: local.promoEarned + remote.promoEarned,
      rewardsEarned: local.rewardsEarned + remote.rewardsEarned,
    };
  }
}

export default new RewardsService();
