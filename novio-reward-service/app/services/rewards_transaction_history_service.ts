/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/explicit-function-return-type, eqeqeq */
import { DateTime } from 'luxon';
import RewardsTransaction from '#models/rewards_transaction';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';
import RewardsSummary from '#models/rewards_summary';
import VoucherMaster from '#models/voucher_master';
import VoucherMasterV2 from '#models/voucher_master_v2';
import BookingTransaction from '#models/booking_transaction';
import {
  RewardsSourceEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from '#contracts/enums/rewards';
import { RewardsTransactionHistoryStatusFilterEnum } from '#contracts/enums/vouchers';
import { BookingStatusEnum } from '#contracts/enums/on_arrival';
import VoucherPricingService, { VoucherPricingTierEnum } from '#services/voucher_pricing_service';

const TRAVEL_PROMO_COINS_SOURCE = 'Travel Promo Coins';

export type TransactionHistoryRowType = {
  id: number;
  legacyId: number | null;
  orderId: string | null;
  transaction_id: number | null;
  bookingTransactionId: number | null;
  bookingReference: string | null;
  onArrivalOrderId: string | null;
  isSubTransaction: boolean | null;
  parentTransactionId: number | null;
  refundPercentage: number | null;
  refundAmount: number | null;
  voucherId: string | null;
  amount: number | null;
  coins: number;
  type: RewardsTransactionTypeEnum;
  purpose: RewardsTransactionPurposeEnum;
  source: string | null;
  displayMessage: string | null;
  status: RewardsTransactionStatusEnum;
  meta: Record<string, unknown> | null;
  createdAt: string;
  startDate: string | null;
  endDate: string | null;
  canViewVoucherDetails: boolean;
  canViewBookingDetails: boolean;
  title: string | null;
  logo: string | null;
};

class RewardsTransactionHistoryService {
  public async getHistory(
    customerId: number,
    page: number,
    limit: number,
    status?: RewardsTransactionHistoryStatusFilterEnum,
  ) {
    const query = RewardsTransaction.query()
      .select([
        `${RewardsTransaction.table}.id as id`,
        `${RewardsTransaction.table}.legacy_id as legacyId`,
        `${RewardsTransaction.table}.order_id as orderId`,
        `${RewardsTransaction.table}.voucher_id as voucherId`,
        `${RewardsTransaction.table}.amount as amount`,
        `${RewardsTransaction.table}.coins as coins`,
        `${RewardsTransaction.table}.type as type`,
        `${RewardsTransaction.table}.purpose as purpose`,
        `${RewardsTransaction.table}.source as source`,
        `${RewardsTransaction.table}.display_message as displayMessage`,
        `${RewardsTransaction.table}.status as status`,
        `${RewardsTransaction.table}.meta as meta`,
        `${RewardsTransaction.table}.created_at as createdAt`,
        `${RewardsTransaction.table}.booking_transaction_id as bookingTransactionId`,
        `${BookingTransaction.table}.booking_reference as bookingReference`,
        `${BookingTransaction.table}.on_arrival_order_id as onArrivalOrderId`,
      ])
      .leftJoin(
        BookingTransaction.table,
        `${RewardsTransaction.table}.booking_transaction_id`,
        `${BookingTransaction.table}.id`,
      )
      .where(`${RewardsTransaction.table}.customer_id`, customerId)
      .andWhere(`${RewardsTransaction.table}.is_deleted`, false);

    this.rewardsTransactionHistoryQueryCondition(query, status);

    const paginated = await query.orderBy(`${RewardsTransaction.table}.created_at`, 'desc').paginate(page, limit);
    const transactions = paginated.all();

    await this.hydrateFlightEarnedTransactionAmounts(transactions);
    await this.hydrateCompletedFlightBookingTransactionAmounts(transactions);
    await this.hydrateFlightBookingRefundTransactionAmounts(transactions);

    const promoTransactionIds = transactions
      .filter((t: any) =>
        [RewardsTransactionPurposeEnum.PROMO_EARNED, RewardsTransactionPurposeEnum.PROMO_EXPIRED].includes(t.purpose),
      )
      .map((t: any) => t.id);

    const rewardsSummaryMap = new Map<number, { startDate: string | null; endDate: string | null }>();
    if (promoTransactionIds.length > 0) {
      const rewardsSummaries = await RewardsTransactionBreakup.query()
        .innerJoin(
          RewardsSummary.table,
          `${RewardsTransactionBreakup.table}.rewards_summary_id`,
          `${RewardsSummary.table}.id`,
        )
        .whereIn(`${RewardsTransactionBreakup.table}.rewards_transaction_id`, promoTransactionIds)
        .andWhere(`${RewardsTransactionBreakup.table}.is_deleted`, false)
        .pojo<{ startDate: string | null; endDate: string | null; rewardsTransactionId: number }>()
        .select(
          `${RewardsSummary.table}.start_date as "startDate"`,
          `${RewardsSummary.table}.end_date as "endDate"`,
          `${RewardsTransactionBreakup.table}.rewards_transaction_id as "rewardsTransactionId"`,
        );

      for (const summary of rewardsSummaries) {
        rewardsSummaryMap.set(summary.rewardsTransactionId, {
          startDate: summary.startDate,
          endDate: summary.endDate,
        });
      }
    }

    // Only `id` (an exact-named alias) hydrates as a direct model property on
    // this query — every other aliased column here (legacy_id, order_id,
    // voucher_id, display_message, created_at) lands in `$extras` instead,
    // keyed by its alias, because the alias text doesn't match the real
    // raw DB column name. Same reason bookingTransactionId/bookingReference/
    // onArrivalOrderId below were already read via `.$extras`.
    const voucherDetailsMap = await this.getVoucherDetailsMap(transactions);

    const data: TransactionHistoryRowType[] = transactions.map((transaction: any) => {
      const promoSummary = rewardsSummaryMap.get(transaction.id);
      const voucherId = transaction.$extras.voucherId;
      const resolvedVoucher = voucherId
        ? voucherDetailsMap.get(`${voucherId}:${Number(transaction.coins) || 0}`)
        : undefined;

      const canViewVoucherDetails =
        transaction.status === RewardsTransactionStatusEnum.COMPLETED &&
        transaction.purpose === RewardsTransactionPurposeEnum.VOUCHER_PURCHASE;

      const canViewBookingDetails = transaction.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING;

      let finalSource = transaction.source;
      if (finalSource === RewardsSourceEnum.SBM) {
        finalSource = 'SBM novio Credit Card';
      } else if (finalSource === RewardsSourceEnum.UPI) {
        finalSource = 'novio UPI';
      } else if (finalSource === RewardsSourceEnum.DCB) {
        finalSource = 'DCB novio Credit Card';
      } else if (finalSource === RewardsSourceEnum.FLIGHTS) {
        finalSource = 'novio flight booking';
      } else if (finalSource === RewardsSourceEnum.IOB) {
        finalSource = 'IOB';
      }

      const rawAmount = this.normalizeTransactionAmount(transaction.amount);

      let finalStatus = transaction.status;
      if (
        finalStatus === RewardsTransactionStatusEnum.PARTIALLY_REFUNDED ||
        finalStatus === RewardsTransactionStatusEnum.FULLY_REFUNDED
      ) {
        finalStatus = RewardsTransactionStatusEnum.REFUND_SUCCESS;
      }

      let voucherLogo: string | null = null;
      if (resolvedVoucher?.logo) {
        voucherLogo = resolvedVoucher.logo as string;
      } else if (transaction.meta?.voucher?.logo) {
        voucherLogo = transaction.meta.voucher.logo;
      } else if (resolvedVoucher?.voucherBanner) {
        voucherLogo = resolvedVoucher.voucherBanner as string;
      }

      let meta = transaction.meta;
      if (!meta?.voucher && resolvedVoucher) {
        meta = { ...meta, tier: resolvedVoucher.pricingTier, voucher: resolvedVoucher };
      }

      return {
        id: Number(transaction.id),
        legacyId: transaction.$extras.legacyId ? Number(transaction.$extras.legacyId) : null,
        orderId: transaction.$extras.orderId ?? null,
        transaction_id: transaction.$extras.legacyId ? Number(transaction.$extras.legacyId) : Number(transaction.id),
        bookingTransactionId: transaction.$extras.bookingTransactionId
          ? Number(transaction.$extras.bookingTransactionId)
          : null,
        bookingReference: transaction.$extras.bookingReference,
        onArrivalOrderId: transaction.$extras.onArrivalOrderId,
        isSubTransaction: null,
        parentTransactionId: null,
        refundPercentage: null,
        refundAmount: null,
        voucherId,
        amount: rawAmount,
        coins: Number(transaction.coins) || 0,
        type: transaction.type,
        purpose: transaction.purpose,
        source: finalSource,
        displayMessage: transaction.$extras.displayMessage ?? null,
        status: finalStatus,
        meta,
        createdAt: transaction.$extras.createdAt
          ? DateTime.fromJSDate(new Date(transaction.$extras.createdAt)).setZone('Asia/Kolkata').toISO()!
          : '',
        startDate: promoSummary?.startDate ?? null,
        endDate: promoSummary?.endDate ?? null,
        canViewVoucherDetails,
        canViewBookingDetails,
        title: this.getHeadTitleForTransactionHistory(
          transaction.type,
          transaction.purpose,
          transaction.$extras.displayMessage ?? transaction.meta?.remark,
          transaction.source,
        ),
        logo:
          voucherLogo ?? this.getLogoForTransactionHistory(transaction.type, transaction.purpose, transaction.source),
      };
    });

    const m = paginated.getMeta();
    return {
      meta: {
        total: m.total,
        per_page: m.perPage,
        current_page: m.currentPage,
        last_page: m.lastPage,
        first_page: m.firstPage,
        first_page_url: m.firstPageUrl,
        last_page_url: m.lastPageUrl,
        next_page_url: m.nextPageUrl,
        previous_page_url: m.previousPageUrl,
      },
      data,
    };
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

  private async getBookingFinalAmountById(bookingTransactionIds: number[]): Promise<Map<number, number | null>> {
    if (bookingTransactionIds.length === 0) {
      return new Map();
    }
    const rows = await BookingTransaction.query()
      .select([`${BookingTransaction.table}.id as id`, `${BookingTransaction.table}.final_amount as finalAmount`])
      .pojo<{ id: number; finalAmount: number | string | null }>()
      .whereIn(`${BookingTransaction.table}.id`, bookingTransactionIds);
    return new Map(rows.map((row) => [row.id, this.normalizeTransactionAmount(row.finalAmount)]));
  }

  private async hydrateFlightEarnedTransactionAmounts(transactions: any[]): Promise<void> {
    const subset = transactions.filter((t) => t.purpose === RewardsTransactionPurposeEnum.FLIGHT_EARNED);
    if (subset.length === 0) {
      return;
    }
    const ids = subset.map((t) => t.$extras?.bookingTransactionId ?? t.bookingTransactionId).filter(Boolean);
    const amounts = await this.getBookingFinalAmountById(ids);
    subset.forEach((t) => {
      const btId = t.$extras?.bookingTransactionId ?? t.bookingTransactionId;
      if (btId && amounts.has(btId)) {
        const val = amounts.get(btId);
        if (val != null) {
          t.amount = val;
        }
      }
    });
  }

  private async hydrateCompletedFlightBookingTransactionAmounts(transactions: any[]): Promise<void> {
    const subset = transactions.filter(
      (t) =>
        t.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING &&
        t.status === RewardsTransactionStatusEnum.COMPLETED,
    );
    if (subset.length === 0) {
      return;
    }
    const ids = subset.map((t) => t.$extras?.bookingTransactionId ?? t.bookingTransactionId).filter(Boolean);
    const amounts = await this.getBookingFinalAmountById(ids);
    subset.forEach((t) => {
      const btId = t.$extras?.bookingTransactionId ?? t.bookingTransactionId;
      if (btId && amounts.has(btId)) {
        const val = amounts.get(btId);
        if (val != null) {
          t.amount = val;
        }
      }
    });
  }

  private getBookingRefundHistoryTotals(
    meta?: Record<string, any> | null,
    status?: RewardsTransactionStatusEnum,
  ): { amount: number; coins: number } | null {
    const rawRefundDetails = meta?.refundDetails;
    if (!rawRefundDetails || !Array.isArray(rawRefundDetails) || rawRefundDetails.length === 0) {
      return null;
    }
    const refundDetails = rawRefundDetails.map((entry) => ({
      ...entry,
      refundStatus: entry.refundStatus ?? entry.airpayRefundStatus,
    }));
    let filteredDetails = refundDetails;
    if (status === RewardsTransactionStatusEnum.REFUND_INITIATED) {
      filteredDetails = refundDetails.filter((r) => r.refundStatus !== 'SUCCESS');
    } else if (
      status === RewardsTransactionStatusEnum.PARTIALLY_REFUNDED ||
      status === RewardsTransactionStatusEnum.FULLY_REFUNDED
    ) {
      filteredDetails = refundDetails.filter((r) => (r.cashRefund ?? 0) === 0 || r.refundStatus === 'SUCCESS');
    }
    if (filteredDetails.length === 0) {
      return null;
    }
    return filteredDetails.reduce(
      (totals, r) => {
        totals.amount += r.cashRefund ?? 0;
        totals.coins += r.coinsReleased ?? 0;
        return totals;
      },
      { amount: 0, coins: 0 },
    );
  }

  private async hydrateFlightBookingRefundTransactionAmounts(transactions: any[]): Promise<void> {
    const subset = transactions.filter(
      (t) =>
        t.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING &&
        [
          RewardsTransactionStatusEnum.REFUND_INITIATED,
          RewardsTransactionStatusEnum.PARTIALLY_REFUNDED,
          RewardsTransactionStatusEnum.FULLY_REFUNDED,
        ].includes(t.status),
    );
    if (subset.length === 0) {
      return;
    }
    const ids = subset.map((t) => t.$extras?.bookingTransactionId ?? t.bookingTransactionId).filter(Boolean);
    if (ids.length === 0) {
      return;
    }
    const rows = await BookingTransaction.query()
      .select([
        `${BookingTransaction.table}.id as id`,
        `${BookingTransaction.table}.meta as meta`,
        `${BookingTransaction.table}.amount_refunded as amountRefunded`,
      ])
      .pojo<{
        id: number;
        meta: Record<string, unknown> | null;
        amountRefunded: number | string | null;
      }>()
      .whereIn(`${BookingTransaction.table}.id`, ids);
    const dataById = new Map(rows.map((row) => [row.id, row]));
    subset.forEach((t) => {
      const btId = t.$extras?.bookingTransactionId ?? t.bookingTransactionId;
      if (btId) {
        const bookingData = dataById.get(btId);
        const refundTotals = this.getBookingRefundHistoryTotals(bookingData?.meta, t.status);
        if (refundTotals && (refundTotals.amount > 0 || refundTotals.coins > 0)) {
          const normalizedRefundAmount = this.normalizeTransactionAmount(refundTotals.amount);
          t.amount =
            t.status === RewardsTransactionStatusEnum.FULLY_REFUNDED
              ? (this.normalizeTransactionAmount(bookingData?.amountRefunded) ?? normalizedRefundAmount)
              : normalizedRefundAmount;
          t.coins = refundTotals.coins;
        }
      }
    });
  }

  private rewardsTransactionHistoryQueryCondition(query: any, status?: RewardsTransactionHistoryStatusFilterEnum) {
    if (!status) {
      return;
    }
    switch (status) {
      case RewardsTransactionHistoryStatusFilterEnum.IN_PROGRESS:
        query.where(`${RewardsTransaction.table}.status`, RewardsTransactionStatusEnum.IN_PROGRESS);
        break;
      case RewardsTransactionHistoryStatusFilterEnum.FAILED:
        query.where(`${RewardsTransaction.table}.status`, RewardsTransactionStatusEnum.FAILED);
        break;
      case RewardsTransactionHistoryStatusFilterEnum.REFUND:
        query.where((q: any) => {
          q.whereIn(`${RewardsTransaction.table}.status`, [
            RewardsTransactionStatusEnum.REFUND_SUCCESS,
            RewardsTransactionStatusEnum.REFUND_INITIATED,
            RewardsTransactionStatusEnum.FULLY_REFUNDED,
          ]).orWhere((orQ: any) => {
            orQ
              .where(`${RewardsTransaction.table}.status`, RewardsTransactionStatusEnum.PARTIALLY_REFUNDED)
              .andWhere(`${BookingTransaction.table}.booking_status`, BookingStatusEnum.CANCELLED);
          });
        });
        break;
      case RewardsTransactionHistoryStatusFilterEnum.EXPIRED:
        query
          .where(`${RewardsTransaction.table}.status`, RewardsTransactionStatusEnum.COMPLETED)
          .andWhere(`${RewardsTransaction.table}.purpose`, RewardsTransactionPurposeEnum.PROMO_EXPIRED);
        break;
      case RewardsTransactionHistoryStatusFilterEnum.CREDIT:
        query.where(`${RewardsTransaction.table}.type`, RewardsTransactionTypeEnum.CREDIT);
        break;
    }
  }

  // Builds the full voucher-catalog snapshot (steps, T&Cs, pricing tier,
  // product description, etc.) per distinct voucherId+coins combination seen
  // in this page of history, keyed `${voucherId}:${coins}` — the tier isn't
  // stored on the transaction itself, so it's inferred from which tier's
  // coin cost matches what was actually deducted, reusing the same
  // VoucherPricingService.resolveVoucher() the catalog/purchase endpoints
  // already use, rather than re-deriving this shape by hand.
  private async getVoucherDetailsMap(transactions: any[]): Promise<Map<string, Record<string, unknown>>> {
    const detailsMap = new Map<string, Record<string, unknown>>();
    const voucherIds = [...new Set(transactions.map((t) => t.$extras.voucherId).filter(Boolean))] as string[];
    if (!voucherIds.length) {
      return detailsMap;
    }

    const v2Vouchers = await VoucherMasterV2.query().whereIn('id', voucherIds);
    const v2ById = new Map(v2Vouchers.map((v) => [v.id, v]));

    const v1Ids = voucherIds.filter((id) => !v2ById.has(id));
    const v1Vouchers = v1Ids.length ? await VoucherMaster.query().whereIn('id', v1Ids) : [];
    const v1ById = new Map(v1Vouchers.map((v) => [v.id, v]));

    const tiersByAscendingCoins = [
      VoucherPricingTierEnum.NON_CARDED,
      VoucherPricingTierEnum.TIER_2K,
      VoucherPricingTierEnum.TIER_5K,
      VoucherPricingTierEnum.TIER_10K,
    ];

    for (const transaction of transactions) {
      const voucherId = transaction.$extras.voucherId;
      if (!voucherId) {
        continue;
      }
      const coins = Number(transaction.coins) || 0;
      const key = `${voucherId}:${coins}`;
      if (detailsMap.has(key)) {
        continue;
      }

      const v2Voucher = v2ById.get(voucherId);
      if (v2Voucher) {
        const matchedTier =
          tiersByAscendingCoins.find(
            (tier) => VoucherPricingService.resolveVoucher(v2Voucher, tier)?.coins === coins,
          ) ?? VoucherPricingTierEnum.TIER_10K;
        const resolved = VoucherPricingService.resolveVoucher(v2Voucher, matchedTier);
        if (resolved) {
          detailsMap.set(key, resolved as unknown as Record<string, unknown>);
        }
        continue;
      }

      const v1Voucher = v1ById.get(voucherId);
      if (v1Voucher) {
        detailsMap.set(key, {
          id: v1Voucher.id,
          header: v1Voucher.header,
          subHeader: v1Voucher.subHeader,
          brandName: v1Voucher.brandName,
          denomination: v1Voucher.denomination,
          isActive: v1Voucher.isActive,
          partner: v1Voucher.partner,
          productCode: v1Voucher.productCode,
          uatProductCode: v1Voucher.uatProductCode ?? '',
          title: v1Voucher.title,
          productDescription: v1Voucher.productDescription,
          coins: v1Voucher.coins,
          amount: v1Voucher.amount,
          savings: v1Voucher.savings,
          logo: v1Voucher.logo,
          termsAndConditions: v1Voucher.termsAndConditions,
          steps: v1Voucher.steps,
          groupId: v1Voucher.groupId,
          redemptionLink: v1Voucher.redemptionLink,
          taxAndCharges: v1Voucher.taxAndCharges ?? 0,
          voucherBanner: v1Voucher.voucherBanner,
          voucherCardBanner: v1Voucher.voucherCardBanner ?? v1Voucher.voucherBanner,
          category: v1Voucher.category,
          order: v1Voucher.order,
          costToCredilio: v1Voucher.costToCredilio,
          monthlyDenominationRedemptionLimit: v1Voucher.monthlyDenominationRedemptionLimit,
          usesCoins: v1Voucher.coins > 0,
          sourceVersion: 'v1',
        });
      }
    }

    return detailsMap;
  }

  private getHeadTitleForTransactionHistory(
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
    if (type === RewardsTransactionTypeEnum.DEBIT && purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING) {
      return 'novio flight booking';
    }
    if (purpose === RewardsTransactionPurposeEnum.PROMO_EXPIRED) {
      if (source === TRAVEL_PROMO_COINS_SOURCE) {
        return 'novio travel promo coins';
      }
      return 'Promotional Coins';
    }
    return null;
  }

  private getLogoForTransactionHistory(
    type: RewardsTransactionTypeEnum,
    purpose: RewardsTransactionPurposeEnum,
    source?: string,
  ): string | null {
    if (type === RewardsTransactionTypeEnum.DEBIT) {
      if (
        purpose === RewardsTransactionPurposeEnum.VOUCHER_PURCHASE ||
        purpose === RewardsTransactionPurposeEnum.HOTEL_BOOKING
      ) {
        return '';
      }
      if (purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING) {
        return 'https://cdn.novio.in/static/icons/flight-icon.png';
      }
      if (purpose === RewardsTransactionPurposeEnum.PROMO_EXPIRED) {
        return source === TRAVEL_PROMO_COINS_SOURCE
          ? 'https://cdn.novio.in/static/icons/flight-icon.png'
          : 'https://cdn.novio.in/static/icons/promo-icon.png';
      }
      return null;
    }
    if (
      purpose === RewardsTransactionPurposeEnum.PROMO_EARNED ||
      purpose === RewardsTransactionPurposeEnum.PROMO_EXPIRED
    ) {
      return source === TRAVEL_PROMO_COINS_SOURCE
        ? 'https://cdn.novio.in/static/icons/flight-icon.png'
        : 'https://cdn.novio.in/static/icons/promo-icon.png';
    }
    if (purpose === RewardsTransactionPurposeEnum.FLIGHT_EARNED) {
      return 'https://cdn.novio.in/static/icons/flight-icon.png';
    }
    if (
      [
        RewardsTransactionPurposeEnum.UPI_P2M_EARNED,
        RewardsTransactionPurposeEnum.UPI_P2P_EARNED,
        RewardsTransactionPurposeEnum.UPI_CO_BRAND_P2M_EARNED,
      ].includes(purpose)
    ) {
      return 'https://cdn.novio.in/static/icons/upi-icon.png';
    }
    if (purpose === RewardsTransactionPurposeEnum.REWARDS_EARNED) {
      if (source === RewardsSourceEnum.SBM) {
        return 'https://cdn.novio.in/static/icons/sbm-rewards-icon.png';
      }
      if (source === RewardsSourceEnum.DCB) {
        return 'https://cdn.novio.in/static/icons/dcb-rewards-icon.png';
      }
    }
    return null;
  }
}

export default new RewardsTransactionHistoryService();
