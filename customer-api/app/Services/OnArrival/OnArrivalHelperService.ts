import Customer from 'App/Models/Customer';
import { CustomerRewardBalanceType } from 'App/Services/RewardsService';
import NovioCardsService from 'App/Services/NovioCardsService';

export type EffectiveOnArrivalCoinsResult = {
  hasCardIssued: boolean;
  effectiveTotalCoins: number;
};

class OnArrivalHelperService {
  public async getEffectiveOnArrivalCoins(
    customer: Customer,
    balance: CustomerRewardBalanceType,
  ): Promise<EffectiveOnArrivalCoinsResult> {
    const hasCardIssued = await NovioCardsService.hasAnyNovioCardIssued(customer);

    const totalCoins = balance.coins + balance.promoCoins;
    const effectiveTotalCoins = hasCardIssued ? totalCoins : 0;

    return { hasCardIssued, effectiveTotalCoins };
  }
}

export default new OnArrivalHelperService();
