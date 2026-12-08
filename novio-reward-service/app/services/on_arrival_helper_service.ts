import NovioApiClient from '#services/novio_api_client';

export type EffectiveOnArrivalCoinsResult = {
  hasCardIssued: boolean;
  effectiveTotalCoins: number;
};

// Faithful port of customer-api's app/Services/OnArrival/OnArrivalHelperService.ts.
// Card-issuance stays owned by customer-api (NovioCardsService.hasAnyNovioCardIssued),
// so this calls the dedicated hasCardIssued bridge instead of recomputing locally.
class OnArrivalHelperService {
  public async getEffectiveOnArrivalCoins(
    customerId: number,
    balance: { coins: number; promoCoins: number },
  ): Promise<EffectiveOnArrivalCoinsResult> {
    const hasCardIssued = await NovioApiClient.hasCardIssued(customerId);

    const totalCoins = balance.coins + balance.promoCoins;
    const effectiveTotalCoins = hasCardIssued ? totalCoins : 0;

    return { hasCardIssued, effectiveTotalCoins };
  }
}

export default new OnArrivalHelperService();
