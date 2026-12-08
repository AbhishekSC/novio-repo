import { RewardsSummaryStatusEnum, RewardsSummaryTypeEnum } from 'Contracts/enums/Rewards';
import CustomerWalletService from './CustomerWalletService';
import { DateTime } from 'luxon';
import RewardsSummary from 'App/Models/RewardsSummary';
import Event from '@ioc:Adonis/Core/Event';

class RewardsSummaryService {
  public async triggerRewardsSummaryEvents({
    customerId,
    status,
    type,
    createdAt,
  }: {
    customerId: number;
    status?: RewardsSummaryStatusEnum;
    type: RewardsSummaryTypeEnum;
    createdAt: DateTime;
  }): Promise<void> {
    if (status === RewardsSummaryStatusEnum.EXPIRED) {
      await CustomerWalletService.totalCoinsExpirationEvent(customerId);
    }
    await Promise.all([
      CustomerWalletService.coinsBalanceEvent({ customerId, type, createdAt }),
      CustomerWalletService.promotionalCoinsExpirationEvent(customerId),
    ]);
  }

  public async updateRewardsSummary(rewardsSummary: RewardsSummary, payload: Partial<RewardsSummary>): Promise<void> {
    await RewardsSummary.validateUpdate(rewardsSummary.id, payload);

    Event.emit('customer:voucher_initiate', {
      customerId: rewardsSummary.customerId,
      status: payload.status || rewardsSummary.status,
      type: rewardsSummary.type,
      createdAt: rewardsSummary.createdAt,
    });
  }
}

export default new RewardsSummaryService();
