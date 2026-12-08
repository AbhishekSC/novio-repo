import Env from '@ioc:Adonis/Core/Env';
import {
  VelocityLevelEnum,
  VelocityReasonEnum,
  VelocityTimeframeEnum,
  VelocityWarningMessage,
} from 'Contracts/enums/Rewards';
import RewardsVelocityLog from 'App/Models/RewardsVelocityLog';
import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import MonitoringService from './MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Database from '@ioc:Adonis/Lucid/Database';

type VelocityConfigurationReturnType = {
  platformVelocityHourLimit: number;
  platformVelocityDayLimit: number;
  individualVelocityDayLimit: number;
  individualVelocityHourLimit: number;
  individualVelocityMonthlyLimit: number;
};

type RewardsVelocityType = {
  customerId: number;
  voucherId: string;
  level: VelocityLevelEnum;
  timeframe: VelocityTimeframeEnum;
  reason: VelocityReasonEnum;
  limit: number;
  count: number;
};

type RewardRedemptionCountsType = {
  customerHourCount: number;
  customerDayCount: number;
  customerMonthCount: number;
  platformDayCount: number;
  platformHourCount: number;
};

class VelocityCheckService {
  private get getVelocityValues(): VelocityConfigurationReturnType {
    return {
      individualVelocityHourLimit: Env.get('REWARDS_INDIVIDUAL_VELOCITY_HOUR_LIMIT'),
      individualVelocityDayLimit: Env.get('REWARDS_INDIVIDUAL_VELOCITY_DAY_LIMIT'),
      platformVelocityHourLimit: Env.get('REWARDS_PLATFROM_VELOCITY_HOUR_LIMIT'),
      platformVelocityDayLimit: Env.get('REWARDS_PLATFROM_VELOCITY_DAY_LIMIT'),
      individualVelocityMonthlyLimit: Env.get('REWARDS_INDIVIDUAL_VELOCITY_MONTHLY_LIMIT'),
    };
  }

  private async getRedemptionCounts({ customerId }: { customerId: number }): Promise<RewardRedemptionCountsType> {
    const query = `SELECT
      COUNT(*) FILTER(WHERE ${PaymentTransaction.columnName(
        'customerId',
      )} = ${customerId} AND ${PaymentTransaction.columnName(
        'createdAt',
      )} >= DATE_TRUNC('hour', NOW())) AS "customerHourCount",
      COUNT(*) FILTER(WHERE ${PaymentTransaction.columnName(
        'customerId',
      )} = ${customerId} AND ${PaymentTransaction.columnName(
        'createdAt',
      )} >= DATE_TRUNC('day', NOW())) AS "customerDayCount",
      COUNT(*) FILTER(WHERE ${PaymentTransaction.columnName(
        'customerId',
      )} = ${customerId} AND ${PaymentTransaction.columnName(
        'createdAt',
      )} >= DATE_TRUNC('month', NOW())) AS "customerMonthCount",
      COUNT(*) FILTER(WHERE ${PaymentTransaction.columnName(
        'createdAt',
      )} >= DATE_TRUNC('hour', NOW())) AS "platformHourCount",
      COUNT(*) FILTER(WHERE ${PaymentTransaction.columnName(
        'createdAt',
      )} >= DATE_TRUNC('day', NOW())) AS "platformDayCount"
    FROM
      ${PaymentTransaction.table}
    WHERE 
      ${PaymentTransaction.columnName('createdAt')} >= DATE_TRUNC('month', NOW())
      AND ${PaymentTransaction.columnName('transactionStatus')} = 'SUCCESS'
      AND ${PaymentTransaction.columnName('productType')} = 'REWARD';`;

    const result = await Database.rawQuery(query);
    return (
      result?.rows?.[0] ||
      ({
        customerHourCount: 0,
        customerDayCount: 0,
        customerMonthCount: 0,
        platformDayCount: 0,
        platformHourCount: 0,
      } as RewardRedemptionCountsType)
    );
  }

  public async velocityCheck(
    customerId: number,
    voucherId: string,
    voucherName: string,
  ): Promise<{ status: boolean; messages?: string }> {
    const velocityValues = this.getVelocityValues;
    const { customerHourCount, customerDayCount, customerMonthCount, platformHourCount, platformDayCount } =
      await this.getRedemptionCounts({
        customerId,
      });

    const velocityChecks = [
      {
        limit: velocityValues.individualVelocityHourLimit,
        reason: VelocityReasonEnum.INDIVIDUAL_HOUR_WISE_VELOCITY_CHECK_FAILED,
        timeframe: VelocityTimeframeEnum.HOUR,
        level: VelocityLevelEnum.INDIVIDUAL,
        velocityCount: customerHourCount,
        customerId,
      },
      {
        limit: velocityValues.individualVelocityDayLimit,
        reason: VelocityReasonEnum.INDIVIDUAL_DAY_WISE_VELOCITY_CHECK_FAILED,
        timeframe: VelocityTimeframeEnum.DAY,
        level: VelocityLevelEnum.INDIVIDUAL,
        velocityCount: customerDayCount,
        customerId,
      },
      {
        limit: velocityValues.individualVelocityMonthlyLimit,
        reason: VelocityReasonEnum.INDIVIDUAL_MONTH_WISE_VELOCITY_CHECK_FAILED,
        timeframe: VelocityTimeframeEnum.MONTH,
        level: VelocityLevelEnum.INDIVIDUAL,
        velocityCount: customerMonthCount,
        customerId,
      },
      {
        limit: velocityValues.platformVelocityHourLimit,
        reason: VelocityReasonEnum.PLATFORM_DAY_HOUR_VELOCITY_CHECK_FAILED,
        timeframe: VelocityTimeframeEnum.HOUR,
        level: VelocityLevelEnum.PLATFORM,
        velocityCount: platformHourCount,
        customerId,
      },
      {
        limit: velocityValues.platformVelocityDayLimit,
        reason: VelocityReasonEnum.PLATFORM_DAY_WISE_VELOCITY_CHECK_FAILED,
        timeframe: VelocityTimeframeEnum.DAY,
        level: VelocityLevelEnum.PLATFORM,
        velocityCount: platformDayCount,
        customerId,
      },
    ];

    for (const velocityCheck of velocityChecks) {
      const result = await this.checkVelocityLimit(velocityCheck);
      if (!result.status) {
        return await this.createRewardsVelocityLogs(
          {
            voucherId,
            ...velocityCheck,
            count: result.count,
          },
          voucherName,
        );
      }
    }

    return { status: true };
  }

  private async checkVelocityLimit({
    limit,
    velocityCount,
  }: {
    limit: number;
    reason: VelocityReasonEnum;
    timeframe: VelocityTimeframeEnum;
    level: VelocityLevelEnum;
    velocityCount: number;
    customerId: number;
  }): Promise<{ status: boolean; count: number }> {
    if (velocityCount >= limit) {
      return { status: false, count: velocityCount + 1 };
    }
    return { status: true, count: velocityCount };
  }

  public async createRewardsVelocityLogs(
    rewardsVelocity: RewardsVelocityType,
    voucherName: string,
  ): Promise<{ status: boolean; messages?: string }> {
    const messages = VelocityWarningMessage[rewardsVelocity.level]?.[rewardsVelocity.timeframe];
    await RewardsVelocityLog.validateCreate(rewardsVelocity);

    const data = {
      level: rewardsVelocity.level,
      timeframe: rewardsVelocity.timeframe,
      valueBreached: rewardsVelocity.reason,
      voucherId: rewardsVelocity.voucherId,
      voucherName,
    };

    Event.emit('clevertap:system-limit-reached', {
      step: CleverTapEventEnum.SYSTEM_LIMIT_REACHED,
      customerId: rewardsVelocity.customerId,
      ...data,
    });

    Event.emit('mixpanel:system-limit-reached', {
      customerId: rewardsVelocity.customerId,
      ...data,
    });

    MonitoringService.logMetric({
      code: MonitoringCode.SYSTEM_LIMIT_REACHED,
      status: 'error',
      error: data,
    });

    return {
      status: false,
      messages,
    };
  }
}

export default new VelocityCheckService();
