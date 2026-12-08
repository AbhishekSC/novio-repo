import RewardMilestone, { RewardMilestoneDataType, RewardMilestoneTierEnum } from 'App/Models/RewardMilestone';
import { tierMilestoneMapping } from 'Contracts/enums/ScreenView';
import { DateTime } from 'luxon';
import RewardServicePromoEarnCreditProducer from 'App/Kafka/Producers/RewardServicePromoEarnCreditProducer';
import RewardsService from './RewardsService';
import RewardMilestoneHistory from 'App/Models/RewardMilestoneHistory';
import Customer from 'App/Models/Customer';

export const shouldAddPromoCoins = true;

class RewardMilestoneService {
  public async getLatestRewardMilestone(customerId: number): Promise<RewardMilestone | null> {
    return RewardMilestone.query()
      .where(RewardMilestone.columnName('customerId'), customerId)
      .orderBy('created_at', 'desc')
      .first();
  }

  public async isCustomerEligibleForMilestone(customer: Customer): Promise<{ isEligible: boolean; threshold: number }> {
    if (!customer.customerSbmSummary) {
      await customer.load('customerSbmSummary');
    }
    return {
      isEligible: !!(customer.customerSbmSummary?.threshold && customer.customerSbmSummary?.cardIssuedDate),
      threshold: customer.customerSbmSummary?.threshold,
    };
  }

  public async markMilestonesAchievedAndBonusGranted(
    latestMilestone: RewardMilestone,
    earnedCoins: number,
  ): Promise<void> {
    const updatedMilestones = [];
    const milestones = latestMilestone?.milestones?.data ?? [];
    // Coin-ledger crediting (including the Promo bucket it creates) has
    // migrated to novio-reward-service — same documented gap as the other
    // migrated EARN paths for balanceBefore/After tracking and analytics events.
    const bonusTransactions: Promise<void>[] = [];
    let isCompleted = false;

    for (const [index, milestone] of milestones.entries()) {
      const { target, isBonusGranted, reward, awaitingRewardServiceAck } = milestone;

      if (earnedCoins >= target && !isBonusGranted && !awaitingRewardServiceAck) {
        bonusTransactions.push(
          RewardServicePromoEarnCreditProducer.send({
            customerId: latestMilestone.customerId,
            coins: reward,
            source: 'Milestone Bonus',
            startDate: DateTime.now().startOf('day').toISO() as string,
            endDate: DateTime.now().plus({ days: 30 }).endOf('day').toISO() as string,
            meta: {
              tier: latestMilestone.tier,
              milestone: target,
              remark: 'Milestone bonus received',
            },
            sourceReference: `milestone-${latestMilestone.id}-${target}`,
          }),
        );
        // A successful publish only means reward-service received it, not
        // that it actually credited the coins — isBonusGranted is only
        // finalized once PromoEarnAckConsumerHandler hears the real outcome
        // back (mirrors the DCB/SBM earn ack fix). isCompleted keeps its
        // original eager timing, unrelated to this fix.
        milestone.awaitingRewardServiceAck = true;
        isCompleted = index === milestones.length - 1;
      }

      updatedMilestones.push(milestone);
    }
    await Promise.all(bonusTransactions);

    await RewardMilestone.validateUpdate(latestMilestone.id, {
      milestones: { data: updatedMilestones },
      isCompleted,
    });
  }

  public getRewardMilestonesBasedOnTier(
    tier: RewardMilestoneTierEnum,
    thresholdValue: number,
  ): RewardMilestoneDataType[] {
    const tierConfig = tierMilestoneMapping[tier];
    if (!tierConfig || !thresholdValue) {
      return [];
    }

    return tierConfig.map(({ targetMultiplier, bonusPercent }) => {
      const target = Math.round(thresholdValue * targetMultiplier);
      const reward = Math.round(target * bonusPercent);
      return { target, reward, isBonusGranted: false };
    });
  }

  public async createMilestone(
    customerId: number,
    tier: RewardMilestoneTierEnum,
    threshold: number,
  ): Promise<RewardMilestone> {
    const milestones = this.getRewardMilestonesBasedOnTier(tier, threshold);
    return RewardMilestone.validateCreate({
      customerId: customerId,
      tier,
      milestones: { data: milestones },
      isPromoCoinsAdded: shouldAddPromoCoins,
      isCompleted: false,
      milestoneCreationDate: DateTime.now(),
    });
  }

  public async resetMilestone(existingMilestone: RewardMilestone, threshold: number): Promise<void> {
    const newMilestones = this.getRewardMilestonesBasedOnTier(existingMilestone.tier, threshold);

    await RewardMilestone.validateUpdate(existingMilestone.id, {
      milestones: { data: newMilestones },
      isCompleted: false,
      milestoneCreationDate: DateTime.now(),
    });
  }

  public getNextMilestoneTier(currentTier: RewardMilestoneTierEnum): RewardMilestoneTierEnum {
    switch (currentTier) {
      case RewardMilestoneTierEnum.TIER_1:
        return RewardMilestoneTierEnum.TIER_2;
      case RewardMilestoneTierEnum.TIER_2:
        return RewardMilestoneTierEnum.TIER_3;
      case RewardMilestoneTierEnum.TIER_3:
        return RewardMilestoneTierEnum.TIER_3;
      default:
        return RewardMilestoneTierEnum.TIER_1;
    }
  }

  public async handleRewardBonusAllocation(customerId: number): Promise<void> {
    const latestMilestone = await this.getLatestRewardMilestone(customerId);

    if (latestMilestone && !latestMilestone.isCompleted) {
      const { promoEarned, rewardsEarned } = await RewardsService.getCurrentMonthEarnedCoins(customerId);
      const totalEarned = latestMilestone?.isPromoCoinsAdded ? promoEarned + rewardsEarned : rewardsEarned;
      await this.markMilestonesAchievedAndBonusGranted(latestMilestone, totalEarned);
    }
  }

  public async resetMilestoneForCustomer(customer: Customer): Promise<void> {
    const [previousMonthEarnedCoins, isEligibleAndThreshold, rewardMilestone] = await Promise.all([
      RewardsService.getPreviousMonthEarnedCoins(customer.id),
      this.isCustomerEligibleForMilestone(customer),
      this.getLatestRewardMilestone(customer.id),
    ]);

    const { isEligible, threshold } = isEligibleAndThreshold;

    if (!rewardMilestone) {
      if (isEligible) {
        await this.createMilestone(customer.id, RewardMilestoneTierEnum.TIER_1, threshold);
      }
      return;
    }

    const existingMilestoneResetDate = rewardMilestone.createdAt?.toFormat('yyyy-MM');
    if (existingMilestoneResetDate === DateTime.now().toFormat('yyyy-MM')) {
      return;
    }

    const totalEarned = rewardMilestone.isPromoCoinsAdded
      ? previousMonthEarnedCoins.promoEarned + previousMonthEarnedCoins.rewardsEarned
      : previousMonthEarnedCoins.rewardsEarned;

    const milestones = rewardMilestone.milestones?.data;

    const bonusNotGranted = milestones.some((milestone) => !milestone.isBonusGranted);
    if (bonusNotGranted) {
      await this.markMilestonesAchievedAndBonusGranted(rewardMilestone, totalEarned);
      await rewardMilestone.refresh();
    }

    await RewardMilestoneHistory.validateCreate({
      customerId: rewardMilestone.customerId,
      tier: rewardMilestone.tier,
      isPromoCoinsAdded: rewardMilestone.isPromoCoinsAdded,
      isCompleted: rewardMilestone.isCompleted,
      milestoneCreationDate: rewardMilestone.milestoneCreationDate,
      milestones: { data: rewardMilestone.milestones?.data },
      earned: totalEarned,
    });

    if (rewardMilestone.isCompleted) {
      const nextTier = this.getNextMilestoneTier(rewardMilestone.tier);
      await this.createMilestone(customer.id, nextTier, threshold);
    } else {
      await this.resetMilestone(rewardMilestone, threshold);
    }
  }
}

export default new RewardMilestoneService();
