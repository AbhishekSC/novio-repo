import axios, { AxiosInstance } from 'axios';
import Env from '@ioc:Adonis/Core/Env';
import RewardBurnCancelProducer from 'App/Kafka/Producers/RewardBurnCancelProducer';
import { RewardsTransactionPurposeEnum, RewardsTransactionStatusEnum } from 'Contracts/enums/Rewards';

// Synchronous HTTP client to novio-reward-service's BURN API — unlike every
// EARN path (async via Kafka), a voucher purchase has the customer waiting
// on the result, so this is a real-time call, not a forwarded event.
export type InitiateBurnPayloadType = {
  customerId: number;
  coins: number;
  voucherId?: string;
  orderId?: string;
  // Defaults to VOUCHER_PURCHASE on reward-service's side if omitted — only
  // OnArrival needs to pass FLIGHT_BOOKING/HOTEL_BOOKING explicitly.
  purpose?: RewardsTransactionPurposeEnum;
};

class RewardServiceBurnClient {
  private _client?: AxiosInstance;

  // Lazy — Env isn't available yet when this singleton is constructed during
  // static scans like `node ace generate:manifest`, only once the app boots.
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

  public async initiate(payload: InitiateBurnPayloadType): Promise<{ rewardsTransactionId: number }> {
    const response = await this.client.post('/reward/v1/burn/initiate', payload);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to initiate reward-service burn transaction');
    }
    return response.data;
  }

  // Needed before computing a cash-refund amount at the Airpay/PayU
  // auto-refund webhook sites — whether coins were already released (e.g.
  // via a prior FAILED/HOLD release) changes the cash math itself, not just
  // whether to also call refundSpent, so it has to be known beforehand.
  public async getStatus(rewardsTransactionId: number): Promise<RewardsTransactionStatusEnum> {
    const response = await this.client.get(`/reward/v1/burn/${rewardsTransactionId}/status`);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch reward-service transaction status');
    }
    return response.data.status;
  }

  // OnArrival-only — faithful port of alignRewardsTransactionToFullyRefunded,
  // a belt-and-suspenders correction called after a refund flow completes.
  public async forceFullyRefunded(rewardsTransactionId: number): Promise<void> {
    const response = await this.client.post(`/reward/v1/burn/${rewardsTransactionId}/force-fully-refunded`);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to force reward-service transaction to fully refunded');
    }
  }

  public async complete(rewardsTransactionId: number): Promise<void> {
    const response = await this.client.post(`/reward/v1/burn/${rewardsTransactionId}/complete`);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to complete reward-service burn transaction');
    }
  }

  // OnArrival-only — payment success, distinct from booking-confirmation
  // (see reward-service's convertHoldToSpentTransaction doc comment for why
  // this can't just reuse complete()).
  public async convertHoldToSpent(rewardsTransactionId: number): Promise<void> {
    const response = await this.client.post(`/reward/v1/burn/${rewardsTransactionId}/convert-hold-to-spent`);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to convert reward-service hold to spent');
    }
  }

  public async cancel(rewardsTransactionId: number, isReprocess = false): Promise<void> {
    try {
      await RewardBurnCancelProducer.send({ rewardsTransactionId, isReprocess });
    } catch {
      const response = await this.client.post(`/reward/v1/burn/${rewardsTransactionId}/cancel`, { isReprocess });
      if (response.status >= 400) {
        throw new Error(response.data?.message ?? 'Failed to cancel reward-service burn transaction');
      }
    }
  }

  public async refund(rewardsTransactionId: number): Promise<void> {
    const response = await this.client.post(`/reward/v1/burn/${rewardsTransactionId}/refund`);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to refund reward-service burn transaction');
    }
  }

  public async markRefundInitiated(rewardsTransactionId: number): Promise<void> {
    const response = await this.client.post(`/reward/v1/burn/${rewardsTransactionId}/mark-refund-initiated`);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to mark reward-service refund as initiated');
    }
  }

  // OnArrival-only — distinct from markRefundInitiated() above: this one
  // explicitly allows the transition even from COMPLETED (no throw), unlike
  // the voucher-refund-initiation guard. See reward-service's
  // markOnArrivalRefundInitiated doc comment for why these aren't merged.
  public async markOnArrivalRefundInitiated(rewardsTransactionId: number): Promise<void> {
    const response = await this.client.post(`/reward/v1/burn/${rewardsTransactionId}/mark-onarrival-refund-initiated`);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to mark reward-service OnArrival refund as initiated');
    }
  }

  // OnArrival-only — one-time-credit eligibility guard (e.g. Travel Promo
  // Coins): does this customer already have a bucket for this source?
  public async hasRewardsSummaryBucket(customerId: number, source: string): Promise<boolean> {
    const response = await this.client.get(`/reward/v1/customers/${customerId}/has-rewards-summary-bucket`, {
      params: { source },
    });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to check reward-service bucket existence');
    }
    return response.data.exists;
  }

  public async updateRefundStatusToSuccess(
    rewardsTransactionId: number,
  ): Promise<{ refundSuccessDate?: string }> {
    const response = await this.client.post(`/reward/v1/burn/${rewardsTransactionId}/update-refund-status-to-success`);
    return response.data;
  }

  public async clawback(rewardsTransactionId: number, coins: number, reason: string): Promise<void> {
    const response = await this.client.post(`/reward/v1/burn/${rewardsTransactionId}/clawback`, {
      coins,
      reason,
    });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to clawback reward-service coins');
    }
  }

  // OnArrival-only — refunds already-SPENT coins, distinct from refund()
  // above (which reverses a still-HELD voucher purchase). Supports
  // partial/cumulative refunds across multiple requests for the same booking.
  public async refundSpent(
    rewardsTransactionId: number,
    coins: number,
    options?: {
      totalRefundAmount?: number;
      totalAlreadyRefunded?: number;
      originalAmount?: number;
      refundReference?: string;
    },
  ): Promise<void> {
    const response = await this.client.post(`/reward/v1/burn/${rewardsTransactionId}/refund-spent`, {
      coins,
      ...options,
    });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to refund reward-service spent coins');
    }
  }
}

export default new RewardServiceBurnClient();
