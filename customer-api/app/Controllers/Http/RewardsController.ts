import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import RewardsService, {
  PromoCoinsNotificationStatusResponseType,
  RewardsListReturnType,
  RewardsTransactionResponseType,
} from 'App/Services/RewardsService';
import RewardBrandOffersService, { RewardBrandOffersResponseType } from 'App/Services/RewardBrandOffersService';
import RewardsListRequestValidator from 'App/Validators/Requests/RewardsListRequestValidator';
import Mobile from 'App/Models/Mobile';
import fs from 'fs';
import {
  RewardsPurchaseResponseType,
  RewardsRefundStatusResponseType,
  RewardsTransactionStatusResponseType,
} from 'Contracts/enums/Vouchers';
import RewardsTransactionHistoryRequestValidator from 'App/Validators/Requests/RewardsTransactionHistoryRequestValidator';
import { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import { SuccessType } from 'Contracts/types/Core';
import PromoCoinsNotificationStatusUpdatedRequestValidator from 'App/Validators/Requests/PromoCoinsNotificationStatusUpdatedRequestValidator';
import DiscoverySessionService from 'App/Services/DiscoverySessionService';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import VoucherPricingService from 'App/Services/VoucherPricingService';

export default class RewardsController {
  public async getBrandOffers({ auth, request }: HttpContextContract): Promise<RewardBrandOffersResponseType | null> {
    const discoveryToken = request.header('authorization')?.replace('Bearer ', '') || '';
    const discoveryJourney = await DiscoverySessionService.handleTokenBasedJourney(discoveryToken);
    const appVersion = request.header(RequestHeaderEnum.X_APP_VERSION) as string;

    if (discoveryJourney.isDiscoveryUser) {
      const discoverySession = await DiscoverySessionService.getSessionByToken(discoveryToken);
      if (discoverySession && !discoverySession.isExpired()) {
        return RewardBrandOffersService.getBrandOffersForDiscoveryUser();
      }
    }

    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    return RewardBrandOffersService.getBrandOffers(auth.user as Mobile, simBindingSignature, appVersion);
  }

  @RequestValidator(RewardsListRequestValidator)
  public async getAllRewards({ auth, request }: HttpContextContract): Promise<RewardsListReturnType> {
    const { categories, sort, page, limit } = request.body();
    const appVersion = request.header(RequestHeaderEnum.X_APP_VERSION) as string;
    const discoveryToken = request.header('authorization')?.replace('Bearer ', '') || '';
    const shouldUseVoucherMasterV2 = VoucherPricingService.shouldUseVoucherMasterV2(appVersion);

    const discoveryJourney = await DiscoverySessionService.handleTokenBasedJourney(discoveryToken);
    if (discoveryJourney.isDiscoveryUser) {
      const discoverySession = await DiscoverySessionService.getSessionByToken(discoveryToken);
      if (discoverySession && !discoverySession.isExpired()) {
        return shouldUseVoucherMasterV2
          ? RewardsService.getAllRewardsForDiscoveryUserV2({
              sort,
              categories,
              page,
              limit,
              discoveryToken,
              appVersion,
            })
          : RewardsService.getAllRewardsForDiscoveryUser({
              sort,
              categories,
              page,
              limit,
              discoveryToken,
              appVersion,
            });
      }
    }

    return shouldUseVoucherMasterV2
      ? RewardsService.getAllRewardsV2({ mobile: auth.user as Mobile, sort, categories, page, limit, appVersion })
      : RewardsService.getAllRewards({ mobile: auth.user as Mobile, sort, categories, page, limit, appVersion });
  }

  public async purchaseRewardsVoucher({ auth, request }: HttpContextContract): Promise<RewardsPurchaseResponseType> {
    const { voucherId } = request.all();
    const appVersion = request.header(RequestHeaderEnum.X_APP_VERSION) as string;
    return RewardsService.purchaseRewardsVoucher(auth.user as Mobile, { voucherId, appVersion });
  }

  public async getRewardsTransactionStatus({
    auth,
    request,
  }: HttpContextContract): Promise<RewardsTransactionStatusResponseType> {
    const { orderId } = request.all();
    return RewardsService.getRewardsTransactionStatus(auth.user as Mobile, { orderId });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async getRewardInvoice({ request, response }: HttpContextContract): Promise<any> {
    {
      const { rewardId } = request.all();
      const filename = await RewardsService.getRewardInvoice({ rewardId, force: false });

      response.header('Content-Type', 'application/pdf');
      response.header('Content-Disposition', `attachment; filename=${filename}`);
      response.download(filename);

      response.response.on('finish', async () => {
        await fs.promises.unlink(filename);
      });
    }
  }

  public async initiateRefund({ auth, request }: HttpContextContract): Promise<RewardsRefundStatusResponseType> {
    const { orderId } = request.all();
    return RewardsService.initiateTransactionRefund(auth.user as Mobile, { orderId });
  }

  @RequestValidator(RewardsTransactionHistoryRequestValidator)
  public async getRewardsTransactionHistory({
    auth,
    request,
  }: HttpContextContract): Promise<SimplePaginatorContract<RewardsTransactionResponseType>> {
    const { page, limit, status } = request.body();
    return RewardsService.getRewardsTransactionHistory(auth.user as Mobile, page, limit, status);
  }

  public async getPromoCoinsNotificationStatus({
    auth,
  }: HttpContextContract): Promise<PromoCoinsNotificationStatusResponseType> {
    return RewardsService.getPromoCoinsNotificationStatus(auth.user as Mobile);
  }

  @RequestValidator(PromoCoinsNotificationStatusUpdatedRequestValidator)
  public async updatePromoCoinsNotificationStatus({ auth, request }: HttpContextContract): Promise<SuccessType> {
    const { hasViewed } = request.all();
    return RewardsService.updatePromoCoinsNotificationStatus(auth.user as Mobile, hasViewed);
  }
}
