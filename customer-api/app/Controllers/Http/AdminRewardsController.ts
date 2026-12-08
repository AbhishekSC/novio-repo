import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import AdminRewardsService, {
  ReferralLogsResponseType,
  RewardsCoinsResponseType,
} from 'App/Services/AdminRewardsService';
import { RewardServiceAdminRewardsListRowType } from 'App/Services/RewardServiceAdminClient';
import { RewardsTransactionResponseType } from 'App/Services/RewardsService';
import RequestValidator from 'App/Decorators/RequestValidator';
import AdminRewardsCoinsRequestValidator from 'App/Validators/Requests/AdminRewardsCoinsRequestValidator';
import AdminRewardsTransactionHistoryRequestValidator from 'App/Validators/Requests/AdminRewardsTransactionHistoryRequestValidator';

export default class AdminRewardsController {
  @RequestValidator(AdminRewardsCoinsRequestValidator)
  public async getRewardsCoins({ request, auth }: HttpContextContract): Promise<RewardsCoinsResponseType> {
    const { customerId } = request.all();
    return AdminRewardsService.getRewardsCoins(customerId, auth.user?.id);
  }

  @RequestValidator(AdminRewardsTransactionHistoryRequestValidator)
  public async getRewardsTransactionHistory({
    request,
  }: HttpContextContract): Promise<SimplePaginatorContract<RewardsTransactionResponseType>> {
    const { customerId, page, limit } = request.all();
    return AdminRewardsService.getRewardsTransactionHistory(customerId, page, limit);
  }

  @RequestValidator(AdminRewardsTransactionHistoryRequestValidator)
  public async getRewardsList({
    request,
    auth,
  }: HttpContextContract): Promise<{ meta: Record<string, unknown>; data: RewardServiceAdminRewardsListRowType[] }> {
    const { customerId, page, limit } = request.all();
    return AdminRewardsService.getRewardsList(customerId, page, limit, auth.user?.id);
  }

  @RequestValidator(AdminRewardsTransactionHistoryRequestValidator)
  public async getCustomerReferralLogs({
    request,
  }: HttpContextContract): Promise<SimplePaginatorContract<ReferralLogsResponseType>> {
    const { customerId, page, limit } = request.all();
    return AdminRewardsService.getCustomerReferralLogs(customerId, page, limit);
  }
}
