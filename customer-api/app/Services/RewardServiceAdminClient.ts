import axios, { AxiosInstance } from 'axios';
import Env from '@ioc:Adonis/Core/Env';

// Admin voucher-history list — reward-service owns the full composition
// (its own CustomerReward data merged with Payment data it fetches from
// customer-api itself), so this is a pure delegate: the response is
// returned as-is, not reprocessed here.
export type RewardServiceAdminRewardsListRowType = {
  id: number;
  customerId: number;
  voucherId: string;
  voucherDetails: Record<string, unknown> | null;
  coins: number;
  amount: number;
  createdAt: string;
  transactionId: number;
  orderId: string | null;
  modeOfPayment: string | null;
  transactionStatus: string | null;
};

class RewardServiceAdminClient {
  private _client?: AxiosInstance;

  private get client(): AxiosInstance {
    if (!this._client) {
      this._client = axios.create({
        baseURL: Env.get('REWARD_SERVICE_BASE_URL'),
        headers: { 'x-api-key': Env.get('REWARD_SERVICE_API_KEY') },
        validateStatus: () => true,
      });
    }
    return this._client;
  }

  public async getRewardsList(
    customerId: number,
    page: number,
    limit: number,
    adminId?: number,
  ): Promise<{ meta: Record<string, unknown>; data: RewardServiceAdminRewardsListRowType[] }> {
    // x-admin-id is audit-only (reward-service logs it, doesn't gate on it) —
    // closes the "zero visibility into which admin made this request" gap.
    const response = await this.client.get(`/reward/v1/admin/vouchers/${customerId}`, {
      headers: adminId ? { 'x-admin-id': String(adminId) } : undefined,
      params: { page, limit },
    });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch admin rewards list');
    }
    return response.data;
  }

  public async getRewardsCoins(
    customerId: number,
    adminId?: number,
  ): Promise<{
    customerId: number;
    totalCoins: number;
    coins: number;
    promoCoins: number;
    coinsUsed: number;
    coinsExpired: number;
  }> {
    const response = await this.client.get(`/reward/v1/admin/coins/${customerId}`, {
      headers: adminId ? { 'x-admin-id': String(adminId) } : undefined,
    });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch admin rewards coins');
    }
    return response.data;
  }
}

export default new RewardServiceAdminClient();
