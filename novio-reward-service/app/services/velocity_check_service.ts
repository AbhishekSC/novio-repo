import db from '@adonisjs/lucid/services/db';
import env from '#start/env';
import PaymentTransactionCache from '#models/payment_transaction_cache';
import RewardRedemptionBlockList from '#models/reward_redemption_block_list';
import { DateTime } from 'luxon';

type VelocityConfigurationReturnType = {
  platformVelocityHourLimit: number;
  platformVelocityDayLimit: number;
  individualVelocityDayLimit: number;
  individualVelocityHourLimit: number;
  individualVelocityMonthlyLimit: number;
};

type RewardRedemptionCountsType = {
  customerHourCount: number;
  customerDayCount: number;
  customerMonthCount: number;
  platformDayCount: number;
  platformHourCount: number;
};

export class VelocityCheckService {
  private get getVelocityValues(): VelocityConfigurationReturnType {
    return {
      individualVelocityHourLimit: env.get('REWARDS_INDIVIDUAL_VELOCITY_HOUR_LIMIT', 5),
      individualVelocityDayLimit: env.get('REWARDS_INDIVIDUAL_VELOCITY_DAY_LIMIT', 10),
      individualVelocityMonthlyLimit: env.get('REWARDS_INDIVIDUAL_VELOCITY_MONTHLY_LIMIT', 30),
      platformVelocityHourLimit: env.get('REWARDS_PLATFROM_VELOCITY_HOUR_LIMIT', 1000),
      platformVelocityDayLimit: env.get('REWARDS_PLATFROM_VELOCITY_DAY_LIMIT', 10000),
    };
  }

  private async getRedemptionCounts(customerId: number): Promise<RewardRedemptionCountsType> {
    const table = PaymentTransactionCache.table;

    // Note: We use Option A (1:1 Port) where Velocity only looks at SUCCESS.
    // The reconciliation cron and cache table architecture makes this safe to port exactly as-is.
    const query = `
      SELECT
        COUNT(*) FILTER(WHERE customer_id = :customerId AND transaction_date >= DATE_TRUNC('hour', NOW())) AS "customerHourCount",
        COUNT(*) FILTER(WHERE customer_id = :customerId AND transaction_date >= DATE_TRUNC('day', NOW())) AS "customerDayCount",
        COUNT(*) FILTER(WHERE customer_id = :customerId AND transaction_date >= DATE_TRUNC('month', NOW())) AS "customerMonthCount",
        COUNT(*) FILTER(WHERE transaction_date >= DATE_TRUNC('hour', NOW())) AS "platformHourCount",
        COUNT(*) FILTER(WHERE transaction_date >= DATE_TRUNC('day', NOW())) AS "platformDayCount"
      FROM ${table}
      WHERE
        transaction_date >= DATE_TRUNC('month', NOW())
        AND transaction_status = 'SUCCESS'
        AND product_type = 'REWARD';
    `;

    const result = await db.rawQuery(query, { customerId });
    const row = result?.rows?.[0];

    return {
      customerHourCount: Number(row?.customerHourCount || 0),
      customerDayCount: Number(row?.customerDayCount || 0),
      customerMonthCount: Number(row?.customerMonthCount || 0),
      platformHourCount: Number(row?.platformHourCount || 0),
      platformDayCount: Number(row?.platformDayCount || 0),
    };
  }

  public async checkVelocityLimits(customerId: number): Promise<{ status: boolean; messages?: string }> {
    const counts = await this.getRedemptionCounts(customerId);
    const limits = this.getVelocityValues;

    if (counts.customerHourCount >= limits.individualVelocityHourLimit) {
      return { status: false, messages: 'Hourly redemption limit exceeded.' };
    }
    if (counts.customerDayCount >= limits.individualVelocityDayLimit) {
      return { status: false, messages: 'Daily redemption limit exceeded.' };
    }
    if (counts.customerMonthCount >= limits.individualVelocityMonthlyLimit) {
      return { status: false, messages: 'Monthly redemption limit exceeded.' };
    }

    if (counts.platformHourCount >= limits.platformVelocityHourLimit) {
      return { status: false, messages: 'Platform hourly limit exceeded.' };
    }
    if (counts.platformDayCount >= limits.platformVelocityDayLimit) {
      return { status: false, messages: 'Platform daily limit exceeded.' };
    }

    return { status: true };
  }

  public async isCustomerBlockListed(customerId: number): Promise<boolean> {
    const count = await RewardRedemptionBlockList.query().where('customerId', customerId).count('* as total');

    return Number(count[0].$extras.total) > 0;
  }

  public async getCurrentMonthRedeemedDenominationAmount(customerId: number, brandName: string): Promise<number> {
    const startOfMonth = DateTime.now().startOf('month').toSQL();
    const endOfMonth = DateTime.now().endOf('month').toSQL();

    // Using our optimized cache columns: denomination and brand_name!
    const result = await PaymentTransactionCache.query()
      .sum('denomination as totalAmount')
      .where('brandName', brandName)
      .andWhere('customerId', customerId)
      .andWhere('productType', 'REWARD')
      .andWhereIn('transactionStatus', ['SUCCESS', 'TRANSACTION_IN_PROCESS', 'PENDING'])
      .andWhere('transactionDate', '>=', startOfMonth)
      .andWhere('transactionDate', '<', endOfMonth)
      .first();

    return Number(result?.$extras?.totalAmount || 0);
  }
}

export default new VelocityCheckService();
