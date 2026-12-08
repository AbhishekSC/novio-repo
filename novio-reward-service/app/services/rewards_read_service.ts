import { DateTime } from 'luxon';
import db from '@adonisjs/lucid/services/db';
import RewardsSummary from '#models/rewards_summary';
import RewardsTransaction from '#models/rewards_transaction';
import {
  RewardsSummaryStatusEnum,
  RewardsSummaryTypeEnum,
  RewardsTransactionPurposeEnum,
} from '#contracts/enums/rewards';

// Faithful port of the three real aggregate read methods in customer-api's
// RewardsService.ts, scoped to whatever this database actually holds (the
// migrated sources). customer-api adds its own remaining OnArrival-only
// local data on top of these numbers — this service has no OnArrival
// awareness at all, by design.
class RewardsReadService {
  /**
   * Faithful port of RewardsService.getCustomerRewardsBalance() — same
   * ACTIVE + currently-valid-window filter, same promo/regular split.
   */
  public async getCustomerRewardsBalance(customerId: number): Promise<{ promoCoins: number; coins: number }> {
    const currentDate = DateTime.now().toUTC().toISO()!;

    const result = await RewardsSummary.query()
      .where('customerId', customerId)
      .andWhere('status', RewardsSummaryStatusEnum.ACTIVE)
      .andWhere((query) => {
        query
          .andWhere((subQuery) => {
            subQuery.where('startDate', '<=', currentDate).andWhere('endDate', '>=', currentDate);
          })
          .orWhereNull('endDate');
      })
      .select(
        db.raw(
          `COALESCE(SUM(CASE WHEN type = ? THEN balance ELSE 0 END), 0) as promo_coins,
           COALESCE(SUM(CASE WHEN type != ? THEN balance ELSE 0 END), 0) as coins`,
          [RewardsSummaryTypeEnum.PROMOTIONAL, RewardsSummaryTypeEnum.PROMOTIONAL],
        ),
      )
      .pojo<{ promo_coins: string | number; coins: string | number }>()
      .first();

    return {
      promoCoins: Number(result?.promo_coins ?? 0),
      coins: Number(result?.coins ?? 0),
    };
  }

  /**
   * Faithful port of getCurrentMonthEarnedCoins()/getPreviousMonthEarnedCoins()
   * — identical query, only the month offset differs.
   */
  public async getMonthEarnedCoins(
    customerId: number,
    month: 'current' | 'previous',
  ): Promise<{ promoEarned: number; rewardsEarned: number; totalEarned: number }> {
    const monthOffset = month === 'current' ? '0 month' : '1 month';

    const result = await RewardsTransaction.query()
      .where('customerId', customerId)
      .andWhere('status', 'COMPLETED')
      .andWhere('isDeleted', false)
      .andWhere('type', 'CREDIT')
      .andWhereRaw(`DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '${monthOffset}')`)
      .select(
        db.raw(
          `SUM(CASE WHEN purpose = ? THEN coins ELSE 0 END) AS promo_earned,
           SUM(CASE WHEN purpose = ? THEN coins ELSE 0 END) AS rewards_earned,
           SUM(coins) AS total_earned`,
          [RewardsTransactionPurposeEnum.PROMO_EARNED, RewardsTransactionPurposeEnum.REWARDS_EARNED],
        ),
      )
      .pojo<{
        promo_earned: string | number;
        rewards_earned: string | number;
        total_earned: string | number;
      }>()
      .first();

    return {
      promoEarned: Number(result?.promo_earned ?? 0),
      rewardsEarned: Number(result?.rewards_earned ?? 0),
      // Faithful port of CustomerWalletService.getCustomerRewardsSummary's
      // "previous_month_earned" raw sum — every CREDIT regardless of purpose
      // (UPI_*_EARNED included, unlike the two splits above).
      totalEarned: Number(result?.total_earned ?? 0),
    };
  }

  /**
   * Faithful port of CustomerWalletService.getCustomerRewardsSummary's
   * "current_month_spent" raw sum — DEBIT + VOUCHER_PURCHASE, current month.
   * VOUCHER_PURCHASE debits are exclusively this service's domain now (BURN
   * migrated entirely), so no local customer-api contribution is needed here.
   */
  /**
   * Faithful port of customer-api's AdminRewardsService.getRewardsCoins()
   * utilizedCoins computation — sums `spent` across every summary row
   * (coinsUsed) and `balance` of rows whose status is EXPIRED
   * (coinsExpired), against reward-service's own live RewardsSummary table
   * instead of novio-api's frozen local copy.
   */
  public async getCoinsUsedAndExpired(customerId: number): Promise<{ coinsUsed: number; coinsExpired: number }> {
    const result = await RewardsSummary.query()
      .where('customerId', customerId)
      .select(
        db.raw(
          `COALESCE(SUM(spent), 0) as used_coins,
           COALESCE(SUM(CASE WHEN status = ? THEN balance ELSE 0 END), 0) as expired_balance`,
          [RewardsSummaryStatusEnum.EXPIRED],
        ),
      )
      .pojo<{ used_coins: string | number; expired_balance: string | number }>()
      .first();

    return {
      coinsUsed: Number(result?.used_coins ?? 0),
      coinsExpired: Number(result?.expired_balance ?? 0),
    };
  }

  /**
   * Full admin "Rewards Coins" screen response — combines this service's own
   * balance and coinsUsed/coinsExpired primitives into the exact same shape
   * customer-api's AdminRewardsService.getRewardsCoins() used to return, so
   * novio-api's delegate no longer needs to assemble anything itself; it
   * only adds the customerId lookup (still genuinely novio-api's own data).
   */
  public async getRewardsCoinsSummary(customerId: number): Promise<{
    totalCoins: number;
    coins: number;
    promoCoins: number;
    coinsUsed: number;
    coinsExpired: number;
  }> {
    const [{ coins, promoCoins }, { coinsUsed, coinsExpired }] = await Promise.all([
      this.getCustomerRewardsBalance(customerId),
      this.getCoinsUsedAndExpired(customerId),
    ]);

    return { totalCoins: coins + promoCoins, coins, promoCoins, coinsUsed, coinsExpired };
  }

  public async getCurrentMonthCoinSpent(customerId: number): Promise<number> {
    const result = await RewardsTransaction.query()
      .where('customerId', customerId)
      .andWhere('type', 'DEBIT')
      .andWhere('purpose', 'VOUCHER_PURCHASE')
      .andWhere('status', 'COMPLETED')
      .andWhere('isDeleted', false)
      .andWhereRaw(`DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE)`)
      .sum('coins as total')
      .pojo<{ total: string | number }>()
      .first();

    return Number(result?.total ?? 0);
  }
}

export default new RewardsReadService();
