import CustomerTimeline from 'App/Models/CustomerTimeline';
import Comment from 'App/Models/Comment';
import RequestAuthorizer from 'App/Decorators/RequestAuthorizer';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import AdminService, {
  AdminCustomerCreditCardsResponseType,
  AdminCustomerDetailsResponseType,
  AdminCustomerDetailsUnmaskResponseType,
  AdminCustomerListRequestType,
  AdminCustomerListResponseType,
  AdminCustomerValuePackDetailResponseType,
  AdminCustomerValuePackResponseType,
  AdminCustomerWelcomeOfferResponseType,
  AdminCustomerSbmSummaryTimelineType,
  OnboardingStatusesType,
  AdminCustomerDcbSummaryTimelineType,
} from 'App/Services/AdminService';
import { AdminCustomerUpiDetailsResponseType } from 'Contracts/types/OliveUpi';
import AdminCustomerListRequestValidator from 'App/Validators/Requests/AdminCustomerListRequestValidator';
import { CreditCardApplicationType } from 'App/Services/CreditCardApplicationService';
import AdminCustomerApplicationListRequestValidator from 'App/Validators/Requests/AdminCustomerApplicationListRequestValidator';
import GetCustomerIdByMobileRequestValidator from 'App/Validators/Requests/GetCustomerIdByMobileRequestValidator';
import GetTimelineAndCommentRequestValidator from 'App/Validators/Requests/GetTimelineAndCommentRequestValidator';
import CustomerCommentRequestValidator from 'App/Validators/Requests/CustomerCommentRequestValidator';
import Admin from 'App/Models/Admin';
import BatchUpdate from 'App/Models/BatchUpdate';
import AdminShowBatchUpdateRequestValidator from 'App/Validators/Requests/AdminShowBatchUpdateRequestValidator';
import { DateTime } from 'luxon';
import BatchUpdateService from 'App/Services/BatchUpdateService';
import { SuccessType } from 'Contracts/types/Core';
import AdminSbmWelcomeOfferService from 'App/Services/AdminSbmWelcomeOfferService';
import SbmCustomerWelcomeOfferQueueLog from 'App/Models/SbmCustomerWelcomeOfferQueueLog';
import AdminCustomerUnmaskFieldRequestValidator from 'App/Validators/Requests/AdminCustomerUnmaskFieldRequestValidator';
import { SpenseWebhookNameEnum } from 'Contracts/enums/SbmSpense';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerSbmSummaryTimelineRequestValidator from 'App/Validators/Requests/CustomerSbmSummaryTimelineRequestValidator';
import PromotionalCoinQueueLog from 'App/Models/PromotionalCoinQueueLog';
import AdminShowPromotionalCoinsRequestValidator from 'App/Validators/Requests/AdminPromotionalCoinRequestValidator';
import AdminPromotionalCoinService from 'App/Services/AdminPromotionalCoinService';
import fs from 'fs';
import Utils from 'App/Utils/Utils';
import ForbiddenException from 'App/Exceptions/ForbiddenException';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import CustomerDcbSummaryTimelineRequestValidator from 'App/Validators/Requests/CustomerDcbSummaryTimelineRequestValidator';
import AdminReferEarnService from 'App/Services/AdminReferEarnService';
import ReferEarnRewardQueueLog from 'App/Models/ReferEarnRewardQueueLog';
import AdminSbmUserRetentionService from 'App/Services/AdminSbmUserRetentionService';
import SbmUserRetentionQueueLog from 'App/Models/SbmUserRetentionQueueLog';
import AdminRewardsService from 'App/Services/AdminRewardsService';
import SpendVoucherCodeQueueLog from 'App/Models/SpendVoucherCodeQueueLog';
import CustomerSpendVoucherQueueLog from 'App/Models/CustomerSpendVoucherQueueLog';

export default class AdminController {
  @RequestAuthorizer('view')
  public async homepage(): Promise<{ success: boolean }> {
    return { success: true };
  }

  @RequestAuthorizer('view', GetCustomerIdByMobileRequestValidator)
  public async getCustomerIdByMobile({ request }: HttpContextContract): Promise<{ id: number }> {
    const { mobile } = request.all();
    return AdminService.getCustomerIdByMobile(mobile);
  }

  @RequestAuthorizer('view')
  public async getOnboardingStatusList(): Promise<OnboardingStatusesType> {
    return AdminService.getOnboardingStatusList();
  }

  @RequestAuthorizer('view')
  public async getCustomerUpiDetails({ request }: HttpContextContract): Promise<AdminCustomerUpiDetailsResponseType> {
    const { customerId } = request.params();
    return AdminService.getCustomerUpiDetails(customerId);
  }

  @RequestAuthorizer('view', AdminCustomerListRequestValidator)
  public async customerList({
    request,
  }: HttpContextContract): Promise<SimplePaginatorContract<AdminCustomerListResponseType>> {
    const payload = request.all();
    return AdminService.customerList(payload as AdminCustomerListRequestType);
  }

  @RequestAuthorizer('view')
  public async customerDetails({ request, auth }: HttpContextContract): Promise<AdminCustomerDetailsResponseType> {
    const { id } = request.all();
    return AdminService.customerDetails(id, auth.user as Admin);
  }

  @RequestAuthorizer('view', AdminCustomerUnmaskFieldRequestValidator)
  public async unmaskCustomerDetails({
    request,
    auth,
  }: HttpContextContract): Promise<AdminCustomerDetailsUnmaskResponseType> {
    const { customerId, screen, fieldName, responsePath } = request.all();
    return AdminService.unmaskCustomerDetails({
      admin: auth.user as Admin,
      customerId,
      screen,
      fieldName,
      responsePath,
    });
  }

  @RequestAuthorizer('view', AdminCustomerApplicationListRequestValidator)
  public async customerApplications({
    request,
  }: HttpContextContract): Promise<SimplePaginatorContract<CreditCardApplicationType>> {
    const { customerId, page, limit } = request.all();
    return AdminService.customerApplications(customerId, page, limit);
  }

  @RequestAuthorizer('view', AdminCustomerApplicationListRequestValidator)
  public async customerCreditCards({
    request,
  }: HttpContextContract): Promise<SimplePaginatorContract<AdminCustomerCreditCardsResponseType>> {
    const { customerId, page, limit } = request.all();
    return AdminService.customerCreditCards(customerId, page, limit);
  }

  @RequestAuthorizer('view', GetTimelineAndCommentRequestValidator)
  public async getCustomerTimelinesAndComments({
    request,
  }: HttpContextContract): Promise<SimplePaginatorContract<CustomerTimeline>> {
    const { id, page, limit } = request.all();
    return AdminService.getCustomerTimelinesAndComments({
      id,
      limit,
      page,
    });
  }

  @RequestAuthorizer('view', CustomerCommentRequestValidator)
  public async createComment({ request, auth }: HttpContextContract): Promise<Comment | null> {
    const { timelineId, remark } = request.all();
    const adminId = auth.user.id;
    return AdminService.createComment({ modelId: timelineId, remark, adminId } as Comment);
  }

  @RequestAuthorizer('view', AdminCustomerApplicationListRequestValidator)
  public async customerValuePacks({
    request,
  }: HttpContextContract): Promise<SimplePaginatorContract<AdminCustomerValuePackResponseType>> {
    const { customerId, page, limit } = request.all();
    return AdminService.customerValuePacks(customerId, page, limit);
  }

  @RequestAuthorizer('view')
  public async getCustomerValuePackDetails({
    request,
  }: HttpContextContract): Promise<AdminCustomerValuePackDetailResponseType | null> {
    const { customerValuePackId } = request.all();
    return AdminService.getCustomerValuePackDetails(customerValuePackId);
  }

  @RequestAuthorizer('viewList', AdminShowBatchUpdateRequestValidator)
  public async storeLenderMisBatchUpdate(ctx: HttpContextContract): Promise<BatchUpdate> {
    return AdminService.storeLenderMisBatchUpdate(ctx);
  }

  @RequestAuthorizer('viewList', AdminShowBatchUpdateRequestValidator)
  public async showMisBatchUpdate({ request }: HttpContextContract): Promise<BatchUpdate[]> {
    const { page, limit, adminId, from, to, type } = request.all();
    return AdminService.showMisBatchUpdate({ page, limit, adminId, from, to, type });
  }

  @RequestAuthorizer('viewList')
  public async showMisCsvDocument({ params, response }: HttpContextContract): Promise<void> {
    const { csv, filePrefix } = await BatchUpdateService.showMisCsvDocument(params.lenderMisBatchId);
    const fileName = `${filePrefix}-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}.csv`;
    response.header('content-type', 'text/csv');
    response.header('content-disposition', `attachment; filename=${fileName}`);
    response.send(csv);
  }

  @RequestAuthorizer('viewList')
  public async storeSbmWelcomeOffer(ctx: HttpContextContract): Promise<SuccessType> {
    return AdminSbmWelcomeOfferService.storeSbmWelcomeOffer(ctx);
  }

  @RequestAuthorizer('viewList')
  public async showSbmWelcomeOfferLogs({
    auth,
    request,
  }: HttpContextContract): Promise<SbmCustomerWelcomeOfferQueueLog[]> {
    const { page, limit } = request.all();
    return AdminSbmWelcomeOfferService.showSbmWelcomeOfferLogs({ page, limit }, auth.user.id);
  }

  public async downloadSbmWelcomeOfferCsvDocument({ params, response }: HttpContextContract): Promise<void> {
    const { csv, filePrefix } = await AdminSbmWelcomeOfferService.downloadSbmWelcomeOfferCsvDocument(
      params.sbmWelcomeOfferLogId,
    );
    const fileName = `${filePrefix}-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}.csv`;
    response.header('content-type', 'text/csv');
    response.header('content-disposition', `attachment; filename=${fileName}`);
    response.send(csv);
  }

  public async getCustomerWelcomeOffer({
    params,
  }: HttpContextContract): Promise<AdminCustomerWelcomeOfferResponseType | null> {
    return AdminService.getCustomerWelcomeOffer(params.customerId);
  }

  public async getSpenseWebhooks(): Promise<SpenseWebhookNameEnum[]> {
    return AdminService.getSpenseWebhooks();
  }

  public async getCustomerSbmSummary({ params }: HttpContextContract): Promise<
    | (Partial<CustomerSbmSummary> & {
        customerName: string;
        totalEarnedRewards: number;
        promotionalCoins: number;
        normalCoins: number;
        totalSpentCoins: number;
      })
    | null
  > {
    return AdminService.getCustomerSbmSummary(params.customerId);
  }

  @RequestAuthorizer('viewList', CustomerSbmSummaryTimelineRequestValidator)
  public async getCustomerSbmSummaryTimeline({
    request,
  }: HttpContextContract): Promise<AdminCustomerSbmSummaryTimelineType[] | null> {
    const { timelineType, customerId, page, limit } = request.all();
    return AdminService.getCustomerSbmSummaryTimeline({ customerId, timelineType, page, limit });
  }

  @RequestAuthorizer('promotionalCoins')
  public async storePromotionalCoins(ctx: HttpContextContract): Promise<SuccessType> {
    return AdminPromotionalCoinService.storePromotionalCoins(ctx);
  }

  @RequestAuthorizer('promotionalCoins', AdminShowPromotionalCoinsRequestValidator)
  public async showPromotionalCoinLogs({ request }: HttpContextContract): Promise<PromotionalCoinQueueLog[]> {
    const { page, limit } = request.all();
    return AdminPromotionalCoinService.showPromotionalCoinLogs({ page, limit });
  }

  @RequestAuthorizer('promotionalCoins')
  public async downloadPromotionalCoinDocument({ params, response }: HttpContextContract): Promise<void> {
    const { filePath, fileName } = await AdminPromotionalCoinService.downloadPromotionalCoinDocument(
      params.promotionalCoinLogId,
    );

    response.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    response.response.on('finish', async () => {
      await fs.promises.unlink(filePath);
    });
    response.attachment(filePath, fileName);
  }

  public async uploadFileToSftp(
    ctx: HttpContextContract,
  ): Promise<{ success: boolean; message: string; fileName: string }> {
    if (Utils.isProduction()) {
      throw new ForbiddenException('Uploading files to SFTP is not allowed in production environment');
    }
    return AdminService.uploadFileToSftp(ctx);
  }

  public async getCustomerDcbSummary({ params }: HttpContextContract): Promise<
    | (Partial<CustomerDcbSummary> & {
        customerName: string;
        totalEarnedRewards: number;
        promotionalCoins: number;
        normalCoins: number;
        totalSpentCoins: number;
      })
    | null
  > {
    return AdminService.getCustomerDcbSummary(params.customerId);
  }

  @RequestAuthorizer('viewList', CustomerDcbSummaryTimelineRequestValidator)
  public async getCustomerDcbSummaryTimeline({
    request,
  }: HttpContextContract): Promise<AdminCustomerDcbSummaryTimelineType[] | null> {
    const { timelineType, customerId, page, limit } = request.all();
    return AdminService.getCustomerDcbSummaryTimeline({ customerId, timelineType, page, limit });
  }

  @RequestAuthorizer('referEarnPayoutUpload')
  public async storeReferEarnPayoutFile(ctx: HttpContextContract): Promise<SuccessType> {
    return AdminReferEarnService.storeReferEarnPayoutFile(ctx);
  }

  @RequestAuthorizer('referEarnPayoutUpload', AdminShowPromotionalCoinsRequestValidator)
  public async showReferEarnPayoutLogs({ request }: HttpContextContract): Promise<ReferEarnRewardQueueLog[]> {
    const { page, limit } = request.all();
    return AdminReferEarnService.showReferEarnPayoutLogs({ page, limit });
  }

  @RequestAuthorizer('referEarnPayoutUpload')
  public async downloadReferEarnPayoutDocument({ params, response }: HttpContextContract): Promise<void> {
    const { filePath, fileName } = await AdminReferEarnService.downloadReferEarnPayoutDocument(
      params.referEarnRewardQueueLogId,
    );

    response.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    response.response.on('finish', async () => {
      await fs.promises.unlink(filePath);
    });
    response.attachment(filePath, fileName);
  }

  public async storeSbmUserRetention(ctx: HttpContextContract): Promise<SuccessType> {
    return AdminSbmUserRetentionService.storeSbmUserRetention(ctx);
  }

  @RequestAuthorizer('viewList')
  public async showSbmUserRetentionLogs({ auth, request }: HttpContextContract): Promise<SbmUserRetentionQueueLog[]> {
    const { page, limit } = request.all();
    return AdminSbmUserRetentionService.showSbmUserRetentionLogs({ page, limit }, auth.user.id);
  }

  public async downloadSbmUserRetentionCsvDocument({ params, response }: HttpContextContract): Promise<void> {
    const { csv, filePrefix } = await AdminSbmUserRetentionService.downloadSbmUserRetentionCsvDocument(
      params.sbmUserRetentionLogId,
    );
    const fileName = `${filePrefix}-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}.csv`;
    response.header('content-type', 'text/csv');
    response.header('content-disposition', `attachment; filename=${fileName}`);
    response.send(csv);
  }

  @RequestAuthorizer('spendVoucherCode')
  public async storeSpendVoucherCodes(ctx: HttpContextContract): Promise<SuccessType> {
    return AdminRewardsService.storeSpendVoucherCodes(ctx);
  }

  @RequestAuthorizer('spendVoucherCode', AdminShowPromotionalCoinsRequestValidator)
  public async showSpendVoucherCodeLogs({ request }: HttpContextContract): Promise<SpendVoucherCodeQueueLog[]> {
    const { page, limit } = request.all();
    return AdminRewardsService.showSpendVoucherCodeLogs({ page, limit });
  }

  @RequestAuthorizer('spendVoucherCode')
  public async downloadSpendVoucherDocument({ params, response }: HttpContextContract): Promise<void> {
    const { filePath, fileName } = await AdminRewardsService.downloadSpendVoucherCodeDocument(
      params.spendVoucherCodeQueueLogId,
    );

    response.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    response.response.on('finish', async () => {
      await fs.promises.unlink(filePath);
    });
    response.attachment(filePath, fileName);
  }

  @RequestAuthorizer('spendVoucherQualification')
  public async storeCustomerSpendVouchers(ctx: HttpContextContract): Promise<SuccessType> {
    return AdminRewardsService.storeCustomerSpendVouchers(ctx);
  }

  @RequestAuthorizer('spendVoucherQualification', AdminShowPromotionalCoinsRequestValidator)
  public async showCustomerSpendVoucherLogs({ request }: HttpContextContract): Promise<CustomerSpendVoucherQueueLog[]> {
    const { page, limit } = request.all();
    return AdminRewardsService.showCustomerSpendVoucherLogs({ page, limit });
  }

  @RequestAuthorizer('spendVoucherQualification')
  public async downloadCustomerSpendVoucherDocument({ params, response }: HttpContextContract): Promise<void> {
    const { filePath, fileName } = await AdminRewardsService.downloadCustomerSpendVoucherDocument(
      params.customerSpendVoucherQueueLogId,
    );

    response.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    response.response.on('finish', async () => {
      await fs.promises.unlink(filePath);
    });
    response.attachment(filePath, fileName);
  }
}
