import db from '@adonisjs/lucid/services/db';
import { type ChainableContract } from '@adonisjs/lucid/types/querybuilder';
import VoucherMaster from '#models/voucher_master';
import VoucherMasterV2 from '#models/voucher_master_v2';
import RewardsReadService from '#services/rewards_read_service';
import VoucherPricingService, { VoucherPricingTierEnum } from '#services/voucher_pricing_service';
import { RewardsCategoryFilterEnum, RewardSortOrderEnum } from '#contracts/enums/vouchers';

// Real DB columns per pricing tier, matching this service's own migrations
// exactly (VoucherMasterV2's denormalized tier-column blocks) — not derived
// via a camelCase->snake_case guess, to avoid a subtle column-name bug.
const TIER_COLUMNS: Record<
  VoucherPricingTierEnum,
  { amount: string; saving: string; coins: string; isActive: string }
> = {
  [VoucherPricingTierEnum.NON_CARDED]: {
    amount: 'amount_non_carded',
    saving: 'saving_non_carded',
    coins: 'coins_non_carded',
    isActive: 'is_active_non_carded',
  },
  [VoucherPricingTierEnum.TIER_2K]: {
    amount: 'amount2_k',
    saving: 'saving2_k',
    coins: 'coins2_k',
    isActive: 'is_active2_k',
  },
  [VoucherPricingTierEnum.TIER_5K]: {
    amount: 'amount5_k',
    saving: 'saving5_k',
    coins: 'coins5_k',
    isActive: 'is_active5_k',
  },
  [VoucherPricingTierEnum.TIER_10K]: {
    amount: 'amount10_k',
    saving: 'saving10_k',
    coins: 'coins10_k',
    isActive: 'is_active10_k',
  },
};

export type SortType = { key: string; order: RewardSortOrderEnum };

export type VoucherCatalogResponseType = {
  id: string;
  header: string;
  subHeader: string | null;
  brandName?: string;
  groupId: string;
  amount: number;
  denomination: number;
  coins: number;
  savings: number;
  category: string;
  logo: string;
  voucherBanner: string;
  voucherCardBanner: string | null;
  title: string;
  partner: string;
  order: number;
  offer?: number;
};

// Faithful port of customer-api's RewardsService.getAll()/getAllV2() — the
// real V1 (denormalized VoucherMaster) and V2 (VoucherMasterV2,
// pricing-tier-aware) catalog-listing queries. Both dedupe by group_id
// (keeping only the best-fit tier row per group, "offer" = how many other
// rows were deduped away), flag coin-affordability relative to the
// customer's own balance, then sort affordable-first. Bank-card lead data
// for V2's tier resolution is read locally from CustomerCardTierCache (zero
// HTTP calls to novio-api), kept in sync via novio-customer-details-topic.
class VoucherCatalogService {
  public async list(data: {
    customerId: number;
    page: number;
    limit: number;
    sorts?: SortType[];
    categories?: RewardsCategoryFilterEnum[];
  }): Promise<{ data: VoucherCatalogResponseType[]; meta: Record<string, unknown> }> {
    const { customerId, page, limit, sorts, categories } = data;

    const balance = await RewardsReadService.getCustomerRewardsBalance(customerId);
    const customerBalance = balance.coins + balance.promoCoins;

    let orderFilter = [{ column: 'order', order: RewardSortOrderEnum.ASC }];
    if (sorts?.length) {
      orderFilter = sorts.map((sort) => ({ column: sort.key, order: sort.order }));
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
            db.raw(`
              CASE
                WHEN coins > ${customerBalance} THEN 0
                ELSE 1
              END AS coin_status
            `),
            db.raw(`
              ROW_NUMBER() OVER (
                PARTITION BY group_id
                ORDER BY CASE WHEN coins > ${customerBalance} THEN 0 ELSE 1 END DESC, coins DESC
              ) AS rn
            `),
            db.raw(`(COUNT(*) OVER (PARTITION BY group_id)-1)::int as offer`),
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
      .pojo<VoucherCatalogResponseType>()
      .select(
        'id',
        'group_id as groupId',
        'amount',
        'denomination',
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

    const result = await modelQuery.paginate(page, limit);
    const { meta, data: rows } = result.toJSON();
    return { meta, data: rows };
  }

  public async listV2(data: {
    customerId: number;
    page: number;
    limit: number;
    sorts?: SortType[];
    categories?: RewardsCategoryFilterEnum[];
  }): Promise<{ data: VoucherCatalogResponseType[]; meta: Record<string, unknown> }> {
    const { customerId, page, limit, sorts, categories } = data;

    const [balance, cardTier] = await Promise.all([
      RewardsReadService.getCustomerRewardsBalance(customerId),
      VoucherPricingService.getCardTier(customerId),
    ]);
    const customerBalance = balance.coins + balance.promoCoins;
    const pricingTier = VoucherPricingService.getCustomerPricingTier(cardTier);

    let effectivePricingTier =
      customerBalance === 0 && pricingTier !== VoucherPricingTierEnum.NON_CARDED
        ? VoucherPricingTierEnum.NON_CARDED
        : pricingTier;
    const isNonCardedUser = effectivePricingTier === VoucherPricingTierEnum.NON_CARDED;
    // Non-carded vouchers are shown to everyone; pricing itself is decided
    // by eligibility, so the listing always resolves against the top tier.
    if (isNonCardedUser) {
      effectivePricingTier = VoucherPricingTierEnum.TIER_10K;
    }

    let orderFilter = [{ column: 'order', order: RewardSortOrderEnum.ASC }];
    if (sorts?.length) {
      orderFilter = sorts.map((sort) => ({ column: sort.key, order: sort.order }));
    }

    const categoryFilter = categories?.filter(
      (category) =>
        ![RewardsCategoryFilterEnum.ALL, RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS].includes(category),
    );

    const nonCarded = TIER_COLUMNS[VoucherPricingTierEnum.NON_CARDED];
    let amountExpression = nonCarded.amount;
    let savingsExpression = nonCarded.saving;
    let coinsExpression = '0';
    let tierActiveExpression = `${nonCarded.isActive} = true`;

    if (effectivePricingTier !== VoucherPricingTierEnum.NON_CARDED) {
      const tier = TIER_COLUMNS[effectivePricingTier];
      const tierCoinsAvailableExpression = `COALESCE(${tier.coins}, 0) <= ${customerBalance}`;
      const requestedTierApplicableExpression = `${tier.isActive} = true AND ${tierCoinsAvailableExpression}`;
      amountExpression = `CASE WHEN ${requestedTierApplicableExpression} THEN ${tier.amount} ELSE ${nonCarded.amount} END`;
      savingsExpression = `CASE WHEN ${requestedTierApplicableExpression} THEN ${tier.saving} ELSE ${nonCarded.saving} END`;
      coinsExpression = `CASE WHEN ${requestedTierApplicableExpression} THEN COALESCE(${tier.coins}, 0) ELSE 0 END`;
      tierActiveExpression = `(${requestedTierApplicableExpression}) OR ${nonCarded.isActive} = true`;
    }

    const coinStatusExpression = `CASE WHEN ${coinsExpression} > ${customerBalance} THEN 0 ELSE 1 END`;

    const modelQuery = VoucherMasterV2.query()
      .with('vouchers', (builder: ChainableContract) => {
        builder
          .select(
            '*',
            db.raw(`${amountExpression} as amount`),
            db.raw(`${savingsExpression} as savings`),
            db.raw(`${coinsExpression} as coins`),
            db.raw(`${coinStatusExpression} AS coin_status`),
            db.raw(`
              ROW_NUMBER() OVER (
                PARTITION BY group_id
                ORDER BY ${coinStatusExpression} DESC, ${coinsExpression} DESC
              ) AS rn
            `),
            db.raw(`(COUNT(*) OVER (PARTITION BY group_id)-1)::int as offer`),
          )
          .where('is_active', true)
          .whereRaw(`(${tierActiveExpression})`)
          .whereRaw(`(${coinsExpression} <= ? OR ${nonCarded.isActive} = true)`, [customerBalance])
          .if(isNonCardedUser, (ifQuery) => {
            ifQuery.andWhereRaw(`${nonCarded.isActive} = true`);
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
      .pojo<VoucherCatalogResponseType>()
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

    const result = await modelQuery.paginate(page, limit);
    const { meta, data: rows } = result.toJSON();
    return { meta, data: rows };
  }
}

export default new VoucherCatalogService();
