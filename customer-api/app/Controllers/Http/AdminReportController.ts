import AdminReportService from 'App/Services/AdminReportService';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { SuccessType } from 'Contracts/types/Core';
import { ValidationException } from '@ioc:Adonis/Core/Validator';
import { DateTime } from 'luxon';
import { AdminReportEnum } from 'Contracts/enums/AdminReport';
import AdminReportDownloadLog from 'App/Models/AdminReportDownloadLog';
import BadRequestException from 'App/Exceptions/BadRequestException';
import RequestAuthorizer from 'App/Decorators/RequestAuthorizer';
import AdminCustomerApplicationListRequestValidator from 'App/Validators/Requests/AdminCustomerApplicationListRequestValidator';
import AdminGenerateOnboardingReportRequestValidator from 'App/Validators/Requests/AdminGenerateOnboardingReportRequestValidator';
import AdminValuePackReportRequestValidator from 'App/Validators/Requests/AdminValuePackReportRequestValidator';
import AdminSbmCustomerWelcomeOfferRequestValidator from 'App/Validators/Requests/AdminSbmCustomerWeclomeOfferRequestValidator';
import AdminSpenseCallbackReportRequestValidator from 'App/Validators/Requests/AdminSpenseCallbackReportRequestValidator';
import AdminDcbSpenseCallbackReportRequestValidator from 'App/Validators/Requests/AdminDcbSpenseCallbackReportRequestValidator';
import AdminCustomerSbmTransactionLedgerRequestValidator from 'App/Validators/Requests/AdminCustomerSbmTransactionLedgerReportRequestValidator';
import AdminRewardReportRequestValidator from 'App/Validators/Requests/AdminRewardReportRequestValidator';
import AdminCustomerSummaryRequestValidator from 'App/Validators/Requests/AdminCustomerSummaryReportRequestValidator';
import AdminLeadReportRequestValidator from 'App/Validators/Requests/AdminLeadReportRequestValidator';
import OnArrivalReportRequestValidator from 'App/Validators/Requests/OnArrival/OnArrivalReportRequestValidator';

export default class AdminReportController {
  @RequestAuthorizer('viewList', AdminGenerateOnboardingReportRequestValidator)
  public async generateOnboardingReport({
    request,
    auth,
  }: HttpContextContract): Promise<{ link: string } | SuccessType> {
    const { fromDate, toDate } = this.getFromAndToDate(request.all());

    return AdminReportService.generateOnboardingReport({
      fromDate,
      toDate,
      adminId: auth.user.id,
    });
  }

  @RequestAuthorizer('viewList', AdminGenerateOnboardingReportRequestValidator)
  public async generateCreditScoreReport({
    request,
    auth,
  }: HttpContextContract): Promise<{ link: string } | SuccessType> {
    const { fromDate, toDate } = this.getFromAndToDate(request.all());

    return AdminReportService.generateCreditScoreReport({
      fromDate,
      toDate,
      adminId: auth.user.id,
    });
  }

  @RequestAuthorizer('viewList', AdminGenerateOnboardingReportRequestValidator)
  public async generateCreditCardsReport({
    request,
    auth,
  }: HttpContextContract): Promise<{ link: string } | SuccessType> {
    const { fromDate, toDate } = this.getFromAndToDate(request.all());

    return AdminReportService.generateCreditCardsReport({
      fromDate,
      toDate,
      adminId: auth.user.id,
    });
  }

  @RequestAuthorizer('viewList', AdminGenerateOnboardingReportRequestValidator)
  public async generateCustomerListingReport({
    request,
    auth,
  }: HttpContextContract): Promise<{ link: string } | SuccessType> {
    const { fromDate, toDate } = this.getFromAndToDate(request.all());

    return AdminReportService.generateCustomerListingReport({
      fromDate,
      toDate,
      adminId: auth.user.id,
    });
  }

  @RequestAuthorizer('viewList', AdminCustomerApplicationListRequestValidator)
  public async fetchOnboardingReport({ auth, request }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchReportLogs(auth.user.id, AdminReportEnum.CUSTOMER_ONBOARDING, { page, limit });
  }

  @RequestAuthorizer('viewList', AdminCustomerApplicationListRequestValidator)
  public async fetchCreditScoreReportLogs({ auth, request }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchReportLogs(auth.user.id, AdminReportEnum.CREDIT_SCORE, { page, limit });
  }

  @RequestAuthorizer('viewList', AdminCustomerApplicationListRequestValidator)
  public async fetchCreditCardsReportLogs({ auth, request }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchReportLogs(auth.user.id, AdminReportEnum.CREDIT_CARDS, { page, limit });
  }

  @RequestAuthorizer('viewList', AdminCustomerApplicationListRequestValidator)
  public async fetchCustomerListingReportLogs({
    auth,
    request,
  }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchReportLogs(auth.user.id, AdminReportEnum.CUSTOMER_LISTING, { page, limit });
  }

  @RequestAuthorizer('listReports', AdminGenerateOnboardingReportRequestValidator)
  public async generateValuePacksReport({
    auth,
    request,
  }: HttpContextContract): Promise<{ link: string } | SuccessType> {
    const { fromDate, toDate } = this.getFromAndToDate(request.all());
    return AdminReportService.generateValuePacksReport({
      fromDate,
      toDate,
      adminId: auth.user.id,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchValuePacksReportLogs({ auth, request }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchReportLogs(auth.user.id, AdminReportEnum.VALUE_PACKS, { page, limit });
  }

  @RequestAuthorizer('listReports', AdminValuePackReportRequestValidator)
  public async generateCustomerValuePacksReport({
    auth,
    request,
  }: HttpContextContract): Promise<{ link: string } | SuccessType> {
    const { from, to, customerCode, customerMobileNumber, airpayId, isComplimentaryValuePack } = request.all();
    const { fromDate, toDate } = this.getFromAndToDate({ from, to });
    return AdminReportService.generateCustomerValuePacksReport({
      fromDate,
      toDate,
      adminId: auth.user.id,
      customerCode,
      customerMobileNumber,
      airpayId,
      isComplimentaryValuePack: isComplimentaryValuePack === 'true' || false,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchCustomerValuePacksReportLogs({
    auth,
    request,
  }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchReportLogs(auth.user.id, AdminReportEnum.CUSTOMER_VALUE_PACKS, { page, limit });
  }

  @RequestAuthorizer('listReports', AdminSbmCustomerWelcomeOfferRequestValidator)
  public async generateSbmCustomerWelcomeOfferReport({
    auth,
    request,
  }: HttpContextContract): Promise<{ link: string } | SuccessType> {
    const { from, to, customerCode, customerMobileNumber, welcomeOfferPromoCode } = request.all();
    const { fromDate, toDate } = this.getFromAndToDate({ from, to });
    return AdminReportService.generateSbmCustomerWelcomeOfferReport({
      adminId: auth.user.id,
      fromDate,
      toDate,
      customerCode,
      customerMobileNumber,
      welcomeOfferPromoCode,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchSbmCustomerWelcomeOfferReportLogs({
    auth,
    request,
  }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchSbmCustomerWelcomeOfferReportLogs(auth.user.id, AdminReportEnum.SBM_WELCOME_OFFER, {
      page,
      limit,
    });
  }

  @RequestAuthorizer('listReports', AdminSpenseCallbackReportRequestValidator)
  public async generateSpenseCallbackReport({
    auth,
    request,
  }: HttpContextContract): Promise<{ link: string } | SuccessType> {
    const { from, to, spenseWebhookName, customerCode } = request.all();
    const { fromDate, toDate }: { fromDate?: string; toDate?: string } =
      from && to ? this.getFromAndToDate({ from, to }) : {};
    return AdminReportService.generateSpenseCallbackReport({
      adminId: auth.user.id,
      fromDate,
      toDate,
      spenseWebhookName,
      customerCode,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchSpenseCallbackReportLogs({
    auth,
    request,
  }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchSpenseCallbackReportLogs(auth.user.id, AdminReportEnum.SPENSE_CALLBACK_REPORT, {
      page,
      limit,
    });
  }

  @RequestAuthorizer('listReports', AdminDcbSpenseCallbackReportRequestValidator)
  public async generateDcbSpenseCallbackReport({
    auth,
    request,
  }: HttpContextContract): Promise<{ link: string } | SuccessType> {
    const { from, to, dcbSpenseWebhookName, customerCode } = request.all();
    const { fromDate, toDate }: { fromDate?: string; toDate?: string } =
      from && to ? this.getFromAndToDate({ from, to }) : {};
    return AdminReportService.generateDcbSpenseCallbackReport({
      adminId: auth.user.id,
      fromDate,
      toDate,
      dcbSpenseWebhookName,
      customerCode,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchDcbSpenseCallbackReportLogs({
    auth,
    request,
  }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchDcbSpenseCallbackReportLogs(
      auth.user.id,
      AdminReportEnum.DCB_SPENSE_CALLBACK_REPORT,
      {
        page,
        limit,
      },
    );
  }

  @RequestAuthorizer('listReports', AdminCustomerSummaryRequestValidator)
  public async generateCustomerSbmSummaryReport({ auth, request }: HttpContextContract): Promise<SuccessType> {
    const { from, to, customerCode, customerMobileNumber, customerSbmSummaryReportType } = request.all();
    const { fromDate, toDate } = this.getFromAndToDate({ from, to });
    return AdminReportService.generateCustomerSbmSummaryReport({
      adminId: auth.user.id,
      fromDate,
      toDate,
      customerCode,
      customerMobileNumber,
      customerSbmSummaryReportType,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchSbmCustomerSbmSummaryReportLogs({
    auth,
    request,
  }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchSbmCustomerSbmSummaryReportLogs(auth.user.id, AdminReportEnum.CUSTOMER_SBM_SUMMARY, {
      page,
      limit,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerSbmTransactionLedgerRequestValidator)
  public async generateCustomerSbmTransactionLedgerReport({
    auth,
    request,
  }: HttpContextContract): Promise<SuccessType> {
    const { from, to, customerCode } = request.all();
    const { fromDate, toDate } = this.getFromAndToDate({ from, to });
    return AdminReportService.generateCustomerSbmTransactionLedgerReport({
      adminId: auth.user.id,
      fromDate,
      toDate,
      customerCode,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchSbmCustomerSbmTransactionLedgerReportLogs({
    auth,
    request,
  }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchSbmCustomerTransactionsLedgerReportLogs(
      auth.user.id,
      AdminReportEnum.CUSTOMER_SBM_TRANSACTION_LEDGER,
      {
        page,
        limit,
      },
    );
  }

  @RequestAuthorizer('listReports', AdminRewardReportRequestValidator)
  public async generateCustomerRewardsReport({
    auth,
    request,
  }: HttpContextContract): Promise<{ link: string } | SuccessType> {
    const { from, to, customerCode, customerMobileNumber, airpayId, transactionId } = request.all();
    const { fromDate, toDate } = this.getFromAndToDate({ from, to });
    return AdminReportService.generateCustomerRewardsReport({
      fromDate,
      toDate,
      adminId: auth.user.id,
      customerCode,
      customerMobileNumber,
      transactionId: transactionId ?? airpayId,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerSbmTransactionLedgerRequestValidator)
  public async generateCustomerDcbTransactionLedgerReport({
    auth,
    request,
  }: HttpContextContract): Promise<SuccessType> {
    const { from, to, customerCode } = request.all();
    const { fromDate, toDate } = this.getFromAndToDate({ from, to });
    return AdminReportService.generateCustomerDcbTransactionLedgerReport({
      adminId: auth.user.id,
      fromDate,
      toDate,
      customerCode,
    });
  }

  @RequestAuthorizer('listReports', AdminRewardReportRequestValidator)
  public async fetchCustomerDcbTransactionLedgerReportLogs({
    auth,
    request,
  }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchDcbCustomerTransactionsLedgerReportLogs(
      auth.user.id,
      AdminReportEnum.CUSTOMER_DCB_TRANSACTION_LEDGER,
      {
        page,
        limit,
      },
    );
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchCustomerRewardsReportLogs({
    auth,
    request,
  }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchReportLogs(auth.user.id, AdminReportEnum.REWARDS, { page, limit });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private getFromAndToDate({ from, to }: Record<string, any>): { fromDate: string; toDate: string } {
    const fromDate = DateTime.fromFormat(from, 'yyyy-MM-dd');
    const toDate = DateTime.fromFormat(to, 'yyyy-MM-dd');

    if (!fromDate.isValid) {
      throw new ValidationException(false, {
        fromDate: ['Invalid Date format'],
      });
    }

    if (!toDate.isValid) {
      throw new ValidationException(false, {
        toDate: ['Invalid Date format'],
      });
    }

    if (fromDate > toDate) {
      throw new BadRequestException('From Date should always be previous date');
    }

    return {
      fromDate: fromDate.toFormat('yyyy-MM-dd') as string,
      toDate: toDate.toFormat('yyyy-MM-dd') as string,
    };
  }

  @RequestAuthorizer('listReports', AdminCustomerSummaryRequestValidator)
  public async generateCustomerDcbSummaryReport({ auth, request }: HttpContextContract): Promise<SuccessType> {
    const { from, to, customerCode, customerMobileNumber, customerDcbSummaryReportType } = request.all();
    const { fromDate, toDate } = this.getFromAndToDate({ from, to });
    return AdminReportService.generateCustomerDcbSummaryReport({
      adminId: auth.user.id,
      fromDate,
      toDate,
      customerCode,
      customerMobileNumber,
      customerDcbSummaryReportType,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchCustomerDcbSummaryReportLogs({
    auth,
    request,
  }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchCustomerDcbSummaryReportLogs(auth.user.id, AdminReportEnum.CUSTOMER_DCB_SUMMARY, {
      page,
      limit,
    });
  }

  @RequestAuthorizer('listReports', AdminLeadReportRequestValidator)
  public async generateLeadReport({ auth, request }: HttpContextContract): Promise<SuccessType> {
    const { from, to, customerCode, customerMobileNumber, lender, dateFilterType } = request.all();
    const { fromDate, toDate } = this.getFromAndToDate({ from, to });
    return AdminReportService.generateLeadReport({
      adminId: auth.user.id,
      fromDate,
      toDate,
      customerCode,
      customerMobileNumber,
      lender,
      dateFilterType,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchLeadReportLogs({ auth, request }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchLeadReportLogs(auth.user.id, AdminReportEnum.CUSTOMER_LEAD_REPORT, {
      page,
      limit,
    });
  }

  @RequestAuthorizer('listReports', AdminLeadReportRequestValidator)
  public async generateReferEarnReport({ auth, request }: HttpContextContract): Promise<SuccessType> {
    const { from, to, customerCode, customerMobileNumber } = request.all();
    const { fromDate, toDate } = this.getFromAndToDate({ from, to });
    return AdminReportService.generateReferEarnReport({
      adminId: auth.user.id,
      fromDate,
      toDate,
      customerCode,
      customerMobileNumber,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchReferEarnReportLogs({ auth, request }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchReferEarnReportLogs(auth.user.id, AdminReportEnum.REFER_EARN_REPORT, {
      page,
      limit,
    });
  }

  @RequestAuthorizer('listReports', OnArrivalReportRequestValidator)
  public async generateOnArrivalReport({ auth, request }: HttpContextContract): Promise<SuccessType> {
    const { from, to, customerCode } = request.all();
    const { fromDate, toDate } = this.getFromAndToDate({ from, to });
    return AdminReportService.generateOnArrivalReport({
      adminId: auth.user.id,
      fromDate,
      toDate,
      customerCode,
    });
  }

  @RequestAuthorizer('listReports', AdminCustomerApplicationListRequestValidator)
  public async fetchOnArrivalReportLogs({ auth, request }: HttpContextContract): Promise<AdminReportDownloadLog[]> {
    const { page, limit } = request.all();
    return AdminReportService.fetchOnArrivalReportLogs(auth.user.id, AdminReportEnum.ONARRIVAL_REPORT, {
      page,
      limit,
    });
  }
}
